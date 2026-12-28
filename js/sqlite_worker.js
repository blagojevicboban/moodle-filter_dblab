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
 * Trial runs of SQL in a Web Worker. SQLite cannot be interrupted while a statement runs, so a query without an end would
 * freeze the page. The worker keeps a mirror of the database of the workspace and runs everything there first; when that
 * takes too long, the page ends the worker and never runs the query itself. See filter_dblab/engine/sql_guard-lazy.
 *
 * This is a plain script, not an AMD module: a worker has no module loader.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-env worker */
/* global initSqlJs */

(() => {
    // The same lists as in filter_dblab/engine/query_plan-lazy.
    const NOT_PLANNED = ['BEGIN', 'COMMIT', 'END', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'PRAGMA', 'VACUUM', 'ATTACH', 'DETACH',
        'EXPLAIN', 'SELECT', ''];
    const READING = ['SELECT', 'WITH', 'VALUES', 'EXPLAIN', ''];

    let SQL = null;
    let sessions = [null, null];

    const openDatabase = (seed) => {
        const db = typeof seed === 'string' ? new SQL.Database() : new SQL.Database(seed);
        db.run('PRAGMA foreign_keys = ON;');
        if (typeof seed === 'string' && seed.trim()) {
            db.run(seed);
        }
        return db;
    };

    const openSession = (first) => {
        const number = Number(first.filename.replace(/\D/g, ''));
        const random = Math.random;
        Math.random = () => (number + 0.5) / 4294967295;
        try {
            const second = new SQL.Database();
            second.run('PRAGMA foreign_keys = ON;');
            return second;
        } finally {
            Math.random = random;
        }
    };

    const close = (db) => {
        try {
            db?.close();
        } catch (e) {
            // Sessions share one file, which the first of them to close has already removed.
            db.db = null;
        }
    };

    const verbOf = (sql) => {
        let text = sql;
        let previous = null;
        while (text !== previous) {
            previous = text;
            text = text.replace(/^[\s;]+/, '').replace(/^--[^\n]*(\n|$)/, '').replace(/^\/\*[\s\S]*?(\*\/|$)/, '');
        }
        return (text.match(/^[A-Za-z]+/)?.[0] || '').toUpperCase();
    };

    const totalChanges = (db) => db.exec('SELECT total_changes()')[0].values[0][0];

    /**
     * Run a script as the exec() of the page does: the rows after the limit are not read.
     *
     * @param {Object} db SQL.Database instance
     * @param {string} sql Script
     * @param {number} maxRows Maximum rows per statement
     * @returns {boolean} Whether the script may have changed something
     */
    const execute = (db, sql, maxRows) => {
        const before = totalChanges(db);
        let writes = false;
        try {
            for (const statement of db.iterateStatements(sql)) {
                writes = writes || !READING.includes(verbOf(statement.getSQL()));
                try {
                    let rows = 0;
                    while (statement.step() && rows++ < maxRows) {
                        statement.get();
                    }
                } finally {
                    statement.reset();
                }
            }
        } catch (e) {
            // The page meets the same error, and shows it.
        }
        return writes || totalChanges(db) !== before;
    };

    const plan = (db, sql) => {
        db.run('SAVEPOINT dblab_plan');
        try {
            for (const statement of db.iterateStatements(sql)) {
                if (!NOT_PLANNED.includes(verbOf(statement.getSQL()))) {
                    try {
                        statement.step();
                    } finally {
                        statement.reset();
                    }
                }
            }
        } finally {
            db.run('ROLLBACK TO dblab_plan; RELEASE dblab_plan');
        }
    };

    const OPERATIONS = {
        exec: ({session, sql, maxRows}) => execute(sessions[session], sql, maxRows),
        plan: ({session, sql}) => plan(sessions[session], sql),
        tests: ({session, tests}) => {
            for (const {action, check} of tests) {
                const copy = openDatabase(sessions[session].export());
                try {
                    execute(copy, action || '', 500);
                    execute(copy, check || '', 500);
                } finally {
                    close(copy);
                }
            }
        },
        openSession: () => {
            sessions[1] = openSession(sessions[0]);
        },
        closeSession: () => {
            close(sessions[1]);
            sessions[1] = null;
        },
    };

    const run = (operations) => operations.map((operation) => {
        try {
            return Boolean(OPERATIONS[operation.type](operation));
        } catch (e) {
            // An error belongs to the page, which does the same and reports it.
            return false;
        }
    });

    self.onmessage = async({data}) => {
        const {id, open, operations} = data;
        try {
            if (open) {
                self.importScripts(`${open.sqljsBase}/sql-wasm.js`);
                SQL = await initSqlJs({locateFile: (file) => `${open.sqljsBase}/${file}`});
                sessions = [openDatabase(open.seed), null];
            }
            self.postMessage({id, writes: run(operations)});
        } catch (err) {
            self.postMessage({id, error: String(err?.message || err)});
        }
    };
})();
