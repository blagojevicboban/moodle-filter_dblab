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
 * Keeps a query without an end from freezing the page.
 *
 * sql.js runs in the page and SQLite cannot be interrupted there. Everything the user runs is therefore tried first on a
 * mirror of the database in a Web Worker (js/sqlite_worker.js), which can be ended. The page runs it only after the trial
 * has finished in time, so a stopped query has changed nothing. The mirror is rebuilt from the seed and the log of the
 * operations which changed it. Where the worker cannot start, the queries run without a trial.
 *
 * @module     filter_dblab/engine/sql_guard-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Time a trial gets, in milliseconds. */
export const LIMIT_MS = 5000;

/** Time to load SQLite and rebuild the mirror. */
const START_MS = 30000;

/** An unused worker is ended after this time, to free its memory. */
const IDLE_MS = 60000;

/** Raise when js/sqlite_worker.js changes, so that no browser uses its old copy. */
const WORKER_VERSION = 1;

/**
 * Create the guard of one workspace.
 *
 * @param {Object} options
 * @param {string} options.sqljsBase Base URL of filter/dblab/thirdparty/sqljs
 * @param {string|Uint8Array} options.seed What the database was created from
 * @param {number} [options.limit] Time limit of a trial in milliseconds
 * @param {Function} [options.startWorker] Returns a new worker (tests)
 * @returns {{check: Function, note: Function, cancel: Function, reset: Function}}
 */
export const createGuard = ({sqljsBase, seed: firstSeed, limit = LIMIT_MS, startWorker}) => {
    const base = String(sqljsBase || '').replace(/\/+$/, '');
    const start = startWorker || (() => new Worker(`${base}/../../js/sqlite_worker.js?v=${WORKER_VERSION}`));
    let seed = firstSeed;
    let log = [];
    let worker = null;
    let available = true;
    let waiting = null;
    let idle = null;
    let lastId = 0;

    const endWorker = () => {
        clearTimeout(idle);
        worker?.terminate();
        worker = null;
    };

    const settle = (outcome) => {
        if (waiting) {
            const {resolve, timer} = waiting;
            waiting = null;
            clearTimeout(timer);
            resolve(outcome);
        }
    };

    const cancel = () => {
        if (waiting) {
            endWorker();
            settle({state: 'cancelled'});
        }
    };

    const giveUp = () => {
        available = false;
        endWorker();
        settle({state: 'unavailable'});
    };

    const send = (message, ms, onTimeout) => new Promise((resolve) => {
        const id = ++lastId;
        waiting = {id, resolve, timer: setTimeout(onTimeout, ms)};
        worker.postMessage({id, ...message});
    });

    const ensureWorker = async() => {
        if (worker) {
            return 'done';
        }
        try {
            worker = start();
        } catch (e) {
            giveUp();
            return 'unavailable';
        }
        worker.onmessage = ({data}) => {
            if (data.id !== waiting?.id) {
                return;
            }
            if (data.error) {
                giveUp();
            } else {
                settle({state: 'done', writes: data.writes});
            }
        };
        worker.onerror = (event) => {
            event.preventDefault?.();
            giveUp();
        };
        return (await send({open: {sqljsBase: base, seed}, operations: log}, START_MS, giveUp)).state;
    };

    return {
        /**
         * Try operations on the mirror, before the page does the same.
         *
         * @param {Object[]} operations {type: 'exec', session, sql, maxRows}, {type: 'plan', session, sql} or
         *     {type: 'tests', session, tests}
         * @returns {Promise<string>} 'ok', 'timeout', or 'cancelled' when the database was replaced meanwhile
         */
        check: async(operations) => {
            cancel();
            if (!available) {
                return 'ok';
            }
            clearTimeout(idle);
            const ready = await ensureWorker();
            if (ready !== 'done') {
                return ready === 'cancelled' ? ready : 'ok';
            }
            const {state, writes} = await send({operations}, limit, () => {
                endWorker();
                settle({state: 'timeout'});
            });
            if (state === 'done') {
                log.push(...operations.filter((operation, i) => writes[i]));
                idle = setTimeout(endWorker, IDLE_MS);
            }
            return state === 'done' || state === 'unavailable' ? 'ok' : state;
        },
        /**
         * Tell the mirror of something the page has done without a trial: 'openSession' or 'closeSession'.
         *
         * @param {string} type Operation
         */
        note: (type) => {
            cancel();
            log.push({type});
            worker?.postMessage({id: 0, operations: [{type}]});
        },
        cancel,
        /**
         * Follow another database from now on.
         *
         * @param {string|Uint8Array} next What it was created from
         */
        reset: (next) => {
            cancel();
            endWorker();
            seed = next;
            log = [];
        },
    };
};
