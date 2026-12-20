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
 * EXPLAIN QUERY PLAN for a whole editor script, shown as a tree.
 *
 * The script runs inside a savepoint which is rolled back at the end, so a query can be explained before and
 * after a CREATE INDEX in the same script without changing the database.
 *
 * @module     filter_dblab/engine/query_plan-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const SAVEPOINT = 'dblab_plan';
const EXPLAINABLE = new Set(['SELECT', 'WITH', 'INSERT', 'UPDATE', 'DELETE', 'REPLACE']);
// Statements which would end or escape the savepoint, or cannot run inside it.
const SKIPPED = new Set([
    'BEGIN', 'COMMIT', 'END', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'PRAGMA', 'VACUUM', 'ATTACH', 'DETACH', 'EXPLAIN',
]);

/**
 * Remove the comments and white space in front of a statement.
 *
 * @param {string} sql Statement text
 * @returns {string}
 */
export const stripLeadingComments = (sql) => {
    let text = String(sql);
    let previous = null;
    while (text !== previous) {
        previous = text;
        text = text.replace(/^\s+/, '').replace(/^--[^\n]*(\n|$)/, '').replace(/^\/\*[\s\S]*?(\*\/|$)/, '');
    }
    return text;
};

/**
 * Classify one line of a query plan.
 *
 * @param {string} detail Plan line as SQLite words it
 * @returns {string} 'search', 'covering', 'scan', 'temp' or 'other'
 */
export const classifyPlanLine = (detail) => {
    if (/^USE TEMP B-TREE/.test(detail)) {
        return 'temp';
    }
    if (/USING (AUTOMATIC )?COVERING INDEX/.test(detail)) {
        return 'covering';
    }
    if (/^SEARCH /.test(detail)) {
        return 'search';
    }
    return /^SCAN /.test(detail) ? 'scan' : 'other';
};

/**
 * Turn the rows of EXPLAIN QUERY PLAN into a tree.
 *
 * @param {Array<Array>} rows Rows of [id, parent, notused, detail]
 * @returns {Array<{detail: string, kind: string, children: Array}>}
 */
export const buildPlanTree = (rows) => {
    const nodes = new Map();
    const roots = [];
    for (const [id, parent, , detail] of rows) {
        const node = {detail: String(detail), kind: classifyPlanLine(String(detail)), children: []};
        nodes.set(id, node);
        const owner = nodes.get(parent);
        (owner ? owner.children : roots).push(node);
    }
    return roots;
};

/**
 * Explain one statement if it is a query, and apply it if it changes something.
 *
 * @param {Object} db Wrapper from sqlite_runner
 * @param {{sql: string, run: Function}} statement Statement from db.eachStatement
 * @param {Array<Object>} plans Collected plans
 */
const visitStatement = (db, statement, plans) => {
    const text = stripLeadingComments(statement.sql).trim();
    const verb = (text.match(/^[A-Za-z]+/)?.[0] || '').toUpperCase();
    if (!verb || SKIPPED.has(verb)) {
        return;
    }
    if (EXPLAINABLE.has(verb)) {
        const rows = db.exec(`EXPLAIN QUERY PLAN ${text}`, 500)[0]?.values || [];
        if (rows.length) {
            plans.push({sql: text.replace(/;\s*$/, ''), tree: buildPlanTree(rows)});
        }
    }
    // A SELECT changes nothing, and running it could take a long time.
    if (verb !== 'SELECT') {
        statement.run();
    }
};

/**
 * Explain every query of a script in order, applying the other statements, then undo everything.
 *
 * @param {Object} db Wrapper from sqlite_runner
 * @param {string} sql Full SQL editor text
 * @returns {{plans: Array<{sql: string, tree: Array}>, error: (Error|null)}}
 */
export const explainScript = (db, sql) => {
    const plans = [];
    let error = null;
    db.exec(`SAVEPOINT ${SAVEPOINT}`);
    try {
        db.eachStatement(sql, (statement) => visitStatement(db, statement, plans));
    } catch (err) {
        error = err;
    }
    try {
        db.exec(`ROLLBACK TO ${SAVEPOINT}; RELEASE ${SAVEPOINT}`);
    } catch (err) {
        // A statement with OR ROLLBACK or RAISE(ROLLBACK) has already ended the whole transaction.
        error = error || err;
    }
    return {plans, error};
};
