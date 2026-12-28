// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Step-by-step SQL SELECT query decomposer (FROM/JOIN -> WHERE -> GROUP BY/HAVING -> SELECT/ORDER BY).
 *
 * Uses the synced sqlddl tokenizer to locate top-level clause boundaries without breaking on
 * subqueries, string literals or comments.
 *
 * @module     filter_dblab/engine/query_stepper-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {splitStatements, tokenizeSql} from '../codelab/sqlddl-lazy';

const SET_OPS = new Set(['UNION', 'INTERSECT', 'EXCEPT']);
const SINGLE_CLAUSES = new Set(['FROM', 'WHERE', 'HAVING', 'LIMIT']);

/**
 * Record a top-level SQL clause offset when not already captured.
 *
 * @param {Object<string, number>} pos Captured clause map
 * @param {Array<Object>} tokens Token list
 * @param {number} idx Current token index
 */
const recordClause = (pos, tokens, idx) => {
    const upper = tokens[idx].upper;
    if (SINGLE_CLAUSES.has(upper) && pos[upper] === undefined) {
        pos[upper] = tokens[idx].start;
        return;
    }
    if ((upper === 'GROUP' || upper === 'ORDER') && tokens[idx + 1]?.upper === 'BY' && pos[upper] === undefined) {
        pos[upper] = tokens[idx].start;
    }
};

/**
 * Locate top-level clause character offsets inside a single SELECT statement.
 *
 * @param {string} stmt Single SQL SELECT statement
 * @returns {Object<string, number>|null} Map of clause names to start offsets, or null if not a simple SELECT
 */
const findTopLevelClauses = (stmt) => {
    const {tokens} = tokenizeSql(stmt);
    if (!tokens.length || tokens[0].upper !== 'SELECT') {
        return null;
    }
    const pos = {SELECT: tokens[0].start};
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.value === '(') {
            depth++;
        } else if (t.value === ')') {
            depth = Math.max(0, depth - 1);
        } else if (depth === 0) {
            if (SET_OPS.has(t.upper)) {
                return null;
            }
            recordClause(pos, tokens, i);
        }
    }
    return pos.FROM !== undefined ? pos : null;
};

/**
 * Slice a clause from startOffset up to the earliest following clause offset.
 *
 * @param {string} stmt Full statement
 * @param {number} startOffset Start index
 * @param {Array<number|undefined>} nextOffsets Candidate end indices
 * @returns {string}
 */
const sliceClause = (stmt, startOffset, nextOffsets) => {
    const valid = nextOffsets.filter((n) => typeof n === 'number' && n > startOffset);
    const end = valid.length ? Math.min(...valid) : stmt.length;
    return stmt.slice(startOffset, end).trim().replace(/;+$/, '');
};

/**
 * Execute a step preview SQL query safely and wrap its result.
 *
 * @param {Object} db Wrapper from sqlite_runner.createDatabase
 * @param {{stage: string, label: string, sql: string}} step Step from splitQuery
 * @param {number} maxRows Row limit
 * @returns {{stage: string, label: string, sql: string, result: Object, rowCount: number}}
 */
const runStep = (db, step, maxRows) => {
    const res = db.exec(step.sql, maxRows);
    const set = res[0] || {columns: [], values: [], truncated: false};
    return {
        ...step,
        result: set,
        rowCount: set.values.length,
    };
};

/**
 * Decompose the last SELECT statement in sql into logical execution steps, without running them.
 *
 * @param {string} sql Full SQL editor text
 * @returns {Array<{stage: string, label: string, sql: string}>}
 */
export const splitQuery = (sql) => {
    const {tokens} = tokenizeSql(sql);
    const stmts = splitStatements(sql, tokens);
    const selectStmt = [...stmts].reverse().find((s) => s.tokens[0]?.upper === 'SELECT');
    if (!selectStmt) {
        return [];
    }
    const raw = (selectStmt.text ?? sql.slice(selectStmt.start, selectStmt.end)).trim().replace(/;+$/, '');
    const pos = findTopLevelClauses(raw);
    if (!pos) {
        return [{stage: 'final', label: 'SELECT', sql: raw}];
    }

    const fromClause = sliceClause(raw, pos.FROM, [pos.WHERE, pos.GROUP, pos.HAVING, pos.ORDER, pos.LIMIT]);
    const whereClause = pos.WHERE !== undefined
        ? sliceClause(raw, pos.WHERE, [pos.GROUP, pos.HAVING, pos.ORDER, pos.LIMIT]) : '';
    const groupClause = pos.GROUP !== undefined
        ? sliceClause(raw, pos.GROUP, [pos.HAVING, pos.ORDER, pos.LIMIT]) : '';
    const havingClause = pos.HAVING !== undefined
        ? sliceClause(raw, pos.HAVING, [pos.ORDER, pos.LIMIT]) : '';
    const selectClause = sliceClause(raw, pos.SELECT, [pos.FROM]);

    const steps = [];
    steps.push({stage: 'from', label: '1. FROM / JOIN', sql: `SELECT * ${fromClause}`});

    if (whereClause) {
        steps.push({stage: 'where', label: '2. WHERE', sql: `SELECT * ${fromClause} ${whereClause}`});
    }
    if (groupClause) {
        const grpSql = `${selectClause} ${fromClause} ${whereClause} ${groupClause}`.trim();
        steps.push({stage: 'group', label: '3. GROUP BY', sql: grpSql});
    }
    if (havingClause) {
        const havSql = `${selectClause} ${fromClause} ${whereClause} ${groupClause} ${havingClause}`.trim();
        steps.push({stage: 'having', label: '4. HAVING', sql: havSql});
    }
    steps.push({stage: 'final', label: `${steps.length + 1}. SELECT / ORDER`, sql: raw});
    return steps;
};

/**
 * Decompose the last SELECT statement in sql into logical execution steps and run each step.
 *
 * @param {Object} db Wrapper from sqlite_runner.createDatabase
 * @param {string} sql Full SQL editor text
 * @param {number} [maxRows=200] Row cap per step
 * @returns {Array<{stage: string, label: string, sql: string, result: Object, rowCount: number}>}
 */
export const buildQuerySteps = (db, sql, maxRows = 200) => splitQuery(sql).map((step) => runStep(db, step, maxRows));
