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
 * @module     filter_dblab/engine/sqlite_runner
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

let sqlModulePromise = null;
let scriptLoadPromise = null;

/**
 * Load the bundled sql-wasm.js UMD script once per page.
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
 * Create an isolated in-memory SQLite database with foreign keys enabled and optional seed SQL.
 *
 * @param {string} sqljsBase Base URL to filter/dblab/thirdparty/sqljs
 * @param {string} [seedSql=''] Optional CREATE TABLE / INSERT statements
 * @returns {Promise<Object>} Database handle wrapper
 */
export const createDatabase = async(sqljsBase, seedSql = '') => {
    const SQL = await getSqlModule(sqljsBase);
    const db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    if (seedSql && seedSql.trim()) {
        db.run(seedSql);
    }
    return {
        /**
         * Execute SQL statements and return result sets capped at maxRows.
         *
         * @param {string} sql SQL text to run
         * @param {number} [maxRows=500] Maximum rows returned per result set
         * @returns {Array<{columns: string[], values: Array<Array>, truncated: boolean}>}
         */
        exec(sql, maxRows = 500) {
            const raw = db.exec(sql);
            return raw.map((res) => {
                const truncated = res.values.length > maxRows;
                return {
                    columns: res.columns,
                    values: truncated ? res.values.slice(0, maxRows) : res.values,
                    truncated,
                };
            });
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
            db.close();
        },
    };
};
