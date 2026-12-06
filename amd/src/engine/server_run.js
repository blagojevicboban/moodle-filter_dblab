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
 * Running SQL on the CodeLab runner (MariaDB) through the web service of tiny_codelab (DBLab engine "mysql").
 *
 * The runner starts a database for every run, so the script of the exercise (its setup) is sent in front of the code
 * of the student, in one program.
 *
 * @module     filter_dblab/engine/server_run
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Longest program (setup and code) the web service takes, in characters. */
export const MAX_PROGRAM = 60000;

/**
 * The arguments of the web service tiny_codelab_run for one run.
 *
 * @param {number} contextid Context of the page
 * @param {string} setup SQL that prepares the database (MariaDB dialect), may be empty
 * @param {string} code SQL of the student
 * @returns {Object} Arguments, or null when the program is too long
 */
export const buildRequest = (contextid, setup, code) => {
    const program = [String(setup || '').trim(), String(code || '').trim()].filter(Boolean).join('\n');
    if (program.length > MAX_PROGRAM) {
        return null;
    }
    return {contextid, lang: 'mysql', code: program, stdin: ''};
};

/**
 * What to show for the answer of the web service.
 *
 * @param {{status: string, stdout?: string, stderr?: string, cmpinfo?: string, time?: number}} answer
 * @returns {{kind: string, text: string, time: ?number}} kind is "output" (text is the output of the client), "error"
 *     (text is the message of the server) or one of the statuses nolanguage, notconfigured, ratelimit, toolarge,
 *     time, busy when there is no text of the server to show
 */
export const interpretAnswer = (answer) => {
    const status = answer?.status || 'error';
    const time = typeof answer?.time === 'number' ? answer.time : null;
    const message = [answer?.cmpinfo, answer?.stderr].filter((part) => part && part.trim() !== '').join('\n').trim();
    if (['nolanguage', 'notconfigured', 'ratelimit', 'toolarge', 'busy'].includes(status)) {
        return {kind: status, text: '', time};
    }
    if (status === 'ok') {
        return {kind: 'output', text: answer.stdout || '', time};
    }
    if (status === 'time') {
        return {kind: 'time', text: message, time};
    }
    // A statement that fails ends the run: what the earlier statements printed is shown with the error.
    return {kind: 'error', text: message || answer?.stdout || '', time};
};

/**
 * The output of the client in batch mode (tab separated, one header line) as one table.
 *
 * Several result sets are printed one after another without a separator, so only an output with the same number of
 * cells in every line is a table; anything else is left as text (null).
 *
 * @param {string} text Output of the client
 * @returns {?{columns: string[], values: Array<Array<?string>>}}
 */
export const parseBatch = (text) => {
    const lines = String(text || '').replace(/\r?\n$/, '').split(/\r?\n/);
    if (lines.length < 1 || lines[0] === '') {
        return null;
    }
    const rows = lines.map((line) => line.split('\t'));
    if (rows.some((row) => row.length !== rows[0].length)) {
        return null;
    }
    const unescape = (cell) => cell === 'NULL' ? null : cell.replace(/\\([\\tn])/g, (m, c) => ({t: '\t', n: '\n'}[c] || '\\'));
    return {columns: rows[0], values: rows.slice(1).map((row) => row.map(unescape))};
};
