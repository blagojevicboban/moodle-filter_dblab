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
 * SQLite dialect wrapper around the synced CodeLab DDL generator plus live PRAGMA introspection.
 *
 * Keeps the synced amd/src/codelab/sqlddl.js copy untouched while producing valid SQLite DDL.
 *
 * @module     filter_dblab/engine/sqlddl_sqlite-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {generateCreateTable, quoteId} from '../codelab/sqlddl-lazy';

/**
 * Convert a generic table model into valid SQLite CREATE TABLE DDL.
 *
 * SQLite requires INTEGER PRIMARY KEY AUTOINCREMENT on a single-column auto-increment key,
 * and uses double quotes (or unquoted names) rather than MySQL AUTO_INCREMENT.
 *
 * @param {Object} table Table model from sqlddl.parseDdl
 * @returns {string} SQLite CREATE TABLE statement
 */
export const generateSqliteCreateTable = (table) => {
    const cloned = {
        ...table,
        columns: (table.columns || []).map((col) => {
            if (col.autoIncrement) {
                return {...col, type: 'INTEGER'};
            }
            return {...col};
        }),
    };
    let ddl = generateCreateTable(cloned);
    ddl = ddl.replace(/`/g, '"');
    ddl = ddl.replace(/\bAUTO_INCREMENT\s+PRIMARY\s+KEY\b/gi, 'PRIMARY KEY AUTOINCREMENT');
    ddl = ddl.replace(/\bPRIMARY\s+KEY\s+AUTO_INCREMENT\b/gi, 'PRIMARY KEY AUTOINCREMENT');
    ddl = ddl.replace(/\bAUTO_INCREMENT\b/gi, 'AUTOINCREMENT');
    ddl = ddl.replace(/\s+ENGINE\s*=\s*\w+/gi, '');
    ddl = ddl.replace(/\s+DEFAULT\s+CHARSET\s*=\s*\w+/gi, '');
    return ddl;
};

/**
 * Quote a SQLite identifier safely using double quotes.
 *
 * @param {string} name Identifier name
 * @returns {string}
 */
export const quoteSqliteId = (name) => quoteId(name).replace(/`/g, '"');

/**
 * Introspect a live sql.js database wrapper via sqlite_master and PRAGMA statements.
 *
 * @param {Object} db Wrapper returned by sqlite_runner.createDatabase
 * @returns {{tables: Array<Object>, views: Array<string>, indexes: Array<string>, triggers: Array<string>,
 *     ddlSql: string}}
 */
export const introspectDatabase = (db) => {
    const masterRes = db.exec(
        "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
        500
    );
    const rows = masterRes[0]?.values || [];
    const tables = [];
    const views = [];
    const indexes = [];
    const triggers = [];
    const ddlParts = [];

    for (const [type, name, sql] of rows) {
        if (sql) {
            ddlParts.push(`${sql.trim().replace(/;+$/, '')};`);
        }
        if (type === 'view') {
            views.push(String(name));
            continue;
        }
        if (type === 'trigger') {
            triggers.push(String(name));
        } else if (type === 'index') {
            indexes.push(String(name));
        }
        if (type !== 'table') {
            continue;
        }
        const safeName = String(name).replace(/"/g, '""');
        const colRows = db.exec(`PRAGMA table_info("${safeName}");`, 500)[0]?.values || [];
        const fkRows = db.exec(`PRAGMA foreign_key_list("${safeName}");`, 500)[0]?.values || [];
        const cntRows = db.exec(`SELECT COUNT(*) FROM "${safeName}";`, 1)[0]?.values || [[0]];

        const fkByCol = new Map();
        for (const fk of fkRows) {
            fkByCol.set(String(fk[3]), {table: String(fk[2]), column: String(fk[4])});
        }

        const columns = colRows.map((c) => {
            const colName = String(c[1]);
            const fk = fkByCol.get(colName) || null;
            return {
                name: colName,
                type: String(c[2] || 'TEXT'),
                notNull: Boolean(c[3]),
                defaultValue: c[4],
                pk: Number(c[5]) > 0,
                fk,
            };
        });

        tables.push({
            name: String(name),
            rowCount: Number(cntRows[0]?.[0] || 0),
            columns,
        });
    }

    return {
        tables,
        views,
        indexes,
        triggers,
        ddlSql: ddlParts.join('\n\n'),
    };
};
