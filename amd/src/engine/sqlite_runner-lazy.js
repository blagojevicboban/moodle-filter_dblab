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
 * Client-side SQLite WASM loader and database runner (one shared sql.js module per page).
 *
 * Loads sql-wasm.js and sql-wasm.wasm from the bundled thirdparty/sqljs directory with an
 * ArrayBuffer fallback when the web server does not send the application/wasm MIME type.
 *
 * @module     filter_dblab/engine/sqlite_runner-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

let sqlModulePromise = null;
let scriptLoadPromise = null;

/**
 * Load the bundled sql-wasm.js UMD script once per page.
 *
 * The file ends with an anonymous define() when an AMD loader exists. Moodle's requirejs rejects an anonymous define
 * that comes from a plain script tag ("Mismatched anonymous define() module"), so the library is loaded as a named
 * AMD module through requirejs instead. Without a loader (tests, plain pages) a script tag is used.
 *
 * @param {string} scriptUrl URL to sql-wasm.js
 * @returns {Promise<Function>} initSqlJs factory function
 */
const loadSqlJsScript = (scriptUrl) => {
    if (typeof window.initSqlJs === 'function') {
        return Promise.resolve(window.initSqlJs);
    }
    if (!scriptLoadPromise) {
        scriptLoadPromise = new Promise((resolve, reject) => {
            const loader = window.requirejs;
            if (loader && loader.config && typeof loader.config === 'function') {
                const name = 'filter_dblab/sqljs';
                loader.config({paths: {[name]: scriptUrl.replace(/\.js$/, '')}});
                loader([name], (initSqlJs) => {
                    if (typeof initSqlJs === 'function') {
                        resolve(initSqlJs);
                    } else if (typeof window.initSqlJs === 'function') {
                        resolve(window.initSqlJs);
                    } else {
                        reject(new Error('initSqlJs not found after loading sql-wasm.js'));
                    }
                }, reject);
                return;
            }
            const script = document.createElement('script');
            script.src = scriptUrl;
            script.async = true;
            script.onload = () => {
                if (typeof window.initSqlJs === 'function') {
                    resolve(window.initSqlJs);
                } else {
                    reject(new Error('initSqlJs not found after loading sql-wasm.js'));
                }
            };
            script.onerror = () => reject(new Error(`Failed to load ${scriptUrl}`));
            document.head.appendChild(script);
        });
    }
    return scriptLoadPromise;
};

/**
 * Fetch the .wasm binary as an ArrayBuffer so WebAssembly.instantiate works even if the
 * server serves .wasm with application/octet-stream instead of application/wasm.
 *
 * @param {string} wasmUrl URL to sql-wasm.wasm
 * @returns {Promise<ArrayBuffer>}
 */
const fetchWasmBinary = async(wasmUrl) => {
    const response = await fetch(wasmUrl, {credentials: 'same-origin'});
    if (!response.ok) {
        throw new Error(`Failed to fetch ${wasmUrl} (HTTP ${response.status})`);
    }
    return response.arrayBuffer();
};

/**
 * Initialise and cache the shared sql.js WASM module for the current page.
 *
 * @param {string} sqljsBase Base URL to filter/dblab/thirdparty/sqljs
 * @returns {Promise<Object>} The sql.js module (exposing SQL.Database)
 */
export const getSqlModule = (sqljsBase) => {
    if (!sqlModulePromise) {
        const base = String(sqljsBase || '').replace(/\/+$/, '');
        const scriptUrl = `${base}/sql-wasm.js`;
        const wasmUrl = `${base}/sql-wasm.wasm`;
        sqlModulePromise = (async() => {
            const initSqlJs = await loadSqlJsScript(scriptUrl);
            try {
                return await initSqlJs({locateFile: () => wasmUrl});
            } catch (streamErr) {
                const wasmBinary = await fetchWasmBinary(wasmUrl);
                return initSqlJs({wasmBinary});
            }
        })();
    }
    return sqlModulePromise;
};

/**
 * Wrap a sql.js database in the handle used by the workspace.
 *
 * @param {Object} SQL The sql.js module
 * @param {Object} db SQL.Database instance
 * @returns {Object} Database handle wrapper
 */
const wrapDatabase = (SQL, db) => {
    db.run('PRAGMA foreign_keys = ON;');
    return {
        /**
         * Execute SQL statements and return result sets capped at maxRows.
         *
         * Rows after the limit are not read, so a query with endless rows ends too. A query without rows still gives a
         * result set, with its columns.
         *
         * @param {string} sql SQL text to run
         * @param {number} [maxRows=500] Maximum rows returned per result set
         * @returns {Array<{columns: string[], values: Array<Array>, truncated: boolean}>}
         */
        exec(sql, maxRows = 500) {
            const sets = [];
            for (const statement of db.iterateStatements(sql)) {
                const values = [];
                let truncated = false;
                try {
                    while (!truncated && statement.step()) {
                        truncated = values.length >= maxRows;
                        if (!truncated) {
                            values.push(statement.get());
                        }
                    }
                    const columns = statement.getColumnNames();
                    if (columns.length) {
                        sets.push({columns, values, truncated});
                    }
                } finally {
                    statement.reset();
                }
            }
            return sets;
        },
        /**
         * Visit the statements of a script one at a time, as SQLite itself splits them.
         *
         * Each statement is compiled only after the previous visit, so it sees the tables created before it.
         *
         * @param {string} sql SQL script
         * @param {Function} visit Called with {sql, run()} for every statement
         */
        eachStatement(sql, visit) {
            for (const statement of db.iterateStatements(sql)) {
                visit({
                    sql: statement.getSQL(),
                    run() {
                        // The first step performs the whole change of a statement which writes.
                        statement.step();
                        statement.reset();
                    },
                });
            }
        },
        /**
         * Whether a transaction is open on this connection.
         *
         * @returns {boolean}
         */
        inTransaction() {
            try {
                db.exec('BEGIN');
            } catch (e) {
                return true;
            }
            db.exec('ROLLBACK');
            return false;
        },
        /**
         * The database as the bytes of a SQLite file.
         *
         * @returns {Uint8Array}
         */
        exportBytes() {
            return db.export();
        },
        /**
         * Open a second connection to the same database, as a second user would.
         *
         * sql.js names the file of a new database after Math.random(), so the name of this one is replayed.
         *
         * @returns {Object} Database handle wrapper
         */
        openSession() {
            const number = Number(db.filename.replace(/\D/g, ''));
            const random = Math.random;
            let second;
            Math.random = () => (number + 0.5) / 4294967295;
            try {
                second = new SQL.Database();
            } finally {
                Math.random = random;
            }
            if (second.filename !== db.filename) {
                second.close();
                throw new Error('Cannot open a second session with this sql.js build');
            }
            return wrapDatabase(SQL, second);
        },
        /**
         * An independent copy of the database as it is now (committed data only).
         *
         * @returns {Object} Database handle wrapper
         */
        copy() {
            return openDatabase(SQL, db.export());
        },
        /**
         * Return the SQLite engine version string.
         *
         * @returns {string}
         */
        version() {
            const res = db.exec('SELECT sqlite_version()');
            return res[0]?.values[0]?.[0] || '';
        },
        /**
         * Close and free WASM memory for this database instance.
         */
        close() {
            try {
                db.close();
            } catch (e) {
                // Sessions share one file, which the first of them to close has already removed.
                db.db = null;
            }
        },
    };
};

/**
 * Build a database handle from a loaded sql.js module.
 *
 * @param {Object} SQL The sql.js module
 * @param {string|Uint8Array} [seed=''] SQL script, or the bytes of a SQLite database file
 * @returns {Object} Database handle wrapper
 */
export const openDatabase = (SQL, seed = '') => {
    const isFile = typeof seed !== 'string';
    const db = isFile ? new SQL.Database(seed) : new SQL.Database();
    try {
        const handle = wrapDatabase(SQL, db);
        if (isFile) {
            // Fails here, not later, when the file is damaged.
            db.exec('SELECT COUNT(*) FROM sqlite_master');
        } else if (seed.trim()) {
            db.run(seed);
        }
        return handle;
    } catch (err) {
        db.close();
        throw err;
    }
};

/**
 * Create an isolated in-memory SQLite database with foreign keys enabled and optional seed.
 *
 * @param {string} sqljsBase Base URL to filter/dblab/thirdparty/sqljs
 * @param {string|Uint8Array} [seed=''] SQL script, or the bytes of a SQLite database file
 * @returns {Promise<Object>} Database handle wrapper
 */
export const createDatabase = async(sqljsBase, seed = '') => openDatabase(await getSqlModule(sqljsBase), seed);
