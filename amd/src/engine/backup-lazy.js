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
 * Backup and restore of a SQLite database: SQL dump and recognition of database files.
 *
 * @module     filter_dblab/engine/backup-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const MAGIC = 'SQLite format 3\u0000';

/** Largest backup file which can be imported, in bytes. */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

/**
 * Check for the header of a SQLite database file.
 *
 * @param {Uint8Array} bytes File contents
 * @returns {boolean}
 */
export const isSqliteFile = (bytes) => bytes.length >= MAGIC.length
    && [...MAGIC].every((char, i) => bytes[i] === char.charCodeAt(0));

/**
 * Quote an identifier with double quotes.
 *
 * @param {*} name Identifier
 * @returns {string}
 */
const quote = (name) => `"${String(name).replace(/"/g, '""')}"`;

/**
 * Read all rows of a query.
 *
 * @param {Object} db Wrapper from sqlite_runner
 * @param {string} sql Query
 * @returns {Array<Array>}
 */
const rowsOf = (db, sql) => db.exec(sql, Number.MAX_SAFE_INTEGER)[0]?.values || [];

/**
 * INSERT statements for all rows of a table, with the values written by SQLite's quote().
 *
 * @param {Object} db Wrapper from sqlite_runner
 * @param {string} table Table name
 * @returns {string[]}
 */
const dumpRows = (db, table) => {
    // Hidden and generated columns cannot be inserted into.
    const columns = rowsOf(db, `PRAGMA table_xinfo(${quote(table)})`).filter((c) => !Number(c[6])).map((c) => quote(c[1]));
    const values = columns.map((c) => `quote(${c})`).join(" || ', ' || ");
    return rowsOf(db, `SELECT ${values} FROM ${quote(table)}`)
        .map((row) => `INSERT INTO ${quote(table)} (${columns.join(', ')}) VALUES (${row[0]});`);
};

/**
 * Write the whole database as an SQL script which recreates it in an empty database.
 *
 * @param {Object} db Wrapper from sqlite_runner
 * @returns {string}
 */
export const dumpSql = (db) => {
    const master = rowsOf(db, "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL "
        + "AND name NOT LIKE 'sqlite_%' ORDER BY rowid");
    const out = ['PRAGMA foreign_keys = OFF;', 'BEGIN TRANSACTION;'];
    for (const [type, name, sql] of master) {
        if (type === 'table') {
            out.push(`${sql};`, ...dumpRows(db, name));
        }
    }
    if (rowsOf(db, "SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").length) {
        out.push('DELETE FROM sqlite_sequence;', ...dumpRows(db, 'sqlite_sequence'));
    }
    // Triggers come after the data, so that restoring does not fire them.
    for (const wanted of ['index', 'view', 'trigger']) {
        out.push(...master.filter((m) => m[0] === wanted).map((m) => `${m[2]};`));
    }
    out.push('COMMIT;', 'PRAGMA foreign_keys = ON;');
    return `${out.join('\n')}\n`;
};
