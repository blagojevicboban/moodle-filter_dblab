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
 * Unit tests of a database (DBLab D5). A test is written as SQL comments around its action:
 *
 *     -- test: negative quantity is refused
 *     INSERT INTO stavka VALUES (1, -5);
 *     -- expect error
 *     -- check: SELECT COUNT(*) FROM stavka
 *     -- rows: [[0]]
 *
 * "-- test:" starts a test and names it. The lines up to the next "-- expect", "-- check:" or "-- test:" are the action.
 * "-- expect error" says the action must fail (otherwise it must succeed). "-- check:" is a query run after the action,
 * and "-- rows:" the rows (JSON, an array of arrays) it must return, in order. Every test runs on a fresh copy of the
 * data. Nothing in a test survives into the next one.
 *
 * @module     filter_dblab/engine/db_tests-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Trim a test read from a script and decode its rows.
 *
 * @param {Object} test Test being read
 * @returns {string} "" or the error of parseTests
 */
const finishTest = (test) => {
    test.action = test.action.trim();
    test.check = test.check.trim();
    if (test.rowsText !== null) {
        if (!test.check) {
            return 'check';
        }
        try {
            test.rows = JSON.parse(test.rowsText);
        } catch (e) {
            test.rows = null;
        }
        if (!Array.isArray(test.rows) || !test.rows.every(Array.isArray)) {
            return 'rows';
        }
    }
    delete test.rowsText;
    return '';
};

/**
 * Read a script of tests.
 *
 * @param {string} text Script
 * @returns {{tests: Array<{name: string, action: string, expectError: boolean, check: string, rows: (Array|null)}>,
 *     error: string}} error is "empty" (no test), "rows" (not JSON rows) or "check" (rows without a check query)
 */
export const parseTests = (text) => {
    const tests = [];
    let current = null;
    let section = 'action';
    for (const line of String(text).split(/\r?\n/)) {
        const head = /^\s*--\s*(test|check|rows)\s*:\s*(.*)$/i.exec(line);
        if (head) {
            const key = head[1].toLowerCase();
            if (key === 'test') {
                current = {name: head[2].trim(), action: '', expectError: false, check: '', rows: null, rowsText: null};
                tests.push(current);
                section = 'action';
            } else if (current) {
                if (key === 'check') {
                    current.check = head[2];
                    section = 'check';
                } else {
                    current.rowsText = head[2];
                    section = 'rows';
                }
            }
        } else if (current && /^\s*--\s*expect\s+error\s*$/i.test(line)) {
            current.expectError = true;
        } else if (current && section === 'action') {
            current.action += line + '\n';
        } else if (current && section === 'check') {
            current.check += '\n' + line;
        } else if (current && section === 'rows') {
            current.rowsText += '\n' + line;
        }
    }
    if (!tests.length) {
        return {tests, error: 'empty'};
    }
    for (const test of tests) {
        const problem = finishTest(test);
        if (problem) {
            return {tests, error: problem};
        }
    }
    return {tests, error: ''};
};

const same = (a, b) => {
    if (typeof a === 'number' || typeof b === 'number') {
        return Number(a) === Number(b) && a !== null && b !== null;
    }
    return a === b;
};

/**
 * Run tests, each on a fresh copy of the data.
 *
 * @param {Function} fresh Returns a new database handle (with exec and close) holding the data under test
 * @param {Array<Object>} tests Tests from parseTests
 * @returns {Array<{name: string, passed: boolean, reason: string, detail: string}>} reason: "" when passed, else
 *     "noerror" (action should have failed), "error" (it failed), "rows" (the check differs), "check" (the check failed)
 */
export const runTests = (fresh, tests) => tests.map((test) => {
    const db = fresh();
    const result = {name: test.name, passed: false, reason: '', detail: ''};
    try {
        let failed = null;
        try {
            if (test.action) {
                db.exec(test.action);
            }
        } catch (err) {
            failed = err;
        }
        if (test.expectError && !failed) {
            result.reason = 'noerror';
        } else if (!test.expectError && failed) {
            result.reason = 'error';
            result.detail = failed.message || String(failed);
        } else if (test.check) {
            try {
                const rows = db.exec(test.check)[0]?.values || [];
                const expected = test.rows || [];
                if (rows.length === expected.length && rows.every((row, i) => row.length === expected[i].length
                        && row.every((cell, j) => same(cell, expected[i][j])))) {
                    result.passed = true;
                } else {
                    result.reason = 'rows';
                    result.detail = JSON.stringify(rows);
                }
            } catch (err) {
                result.reason = 'check';
                result.detail = err.message || String(err);
            }
        } else {
            result.passed = true;
        }
    } finally {
        db.close();
    }
    return result;
});
