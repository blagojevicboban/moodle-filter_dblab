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
 * @module     filter_dblab/engine/server_run-lazy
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
 * Send one run to the web service. Ajax.call gives one promise per request in an array, so the promise of this request is
 * taken out of it: awaiting the array itself would not wait for the answer.
 *
 * @param {{call: Function}} ajax core/ajax
 * @param {Object} request Arguments made by buildRequest
 * @returns {Promise<Object>} the answer of the web service
 */
export const sendRequest = (ajax, request) => ajax.call([{methodname: 'tiny_codelab_run', args: request}])[0];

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
 * The output of the client (the runner prints every result set as a bordered table) as result sets.
 *
 * Anything else, such as the text of a failed run, is not read and gives null.
 *
 * @param {string} text Output of the client
 * @returns {?Array<{columns: string[], values: Array<Array<?string>>}>}
 */
export const parseResultSets = (text) => {
    const lines = String(text || '').split(/\r?\n/);
    while (lines.length && lines[lines.length - 1] === '') {
        lines.pop();
    }
    const isBorder = (line) => /^\+[-+]+\+$/.test(line);
    const isRow = (line) => /^\|.*\|$/.test(line);
    const cells = (line) => line.slice(1, -1).split('|').map((cell) => cell.trim());
    const sets = [];
    let i = 0;
    while (i < lines.length) {
        if (!isBorder(lines[i]) || !isRow(lines[i + 1] ?? '') || !isBorder(lines[i + 2] ?? '')) {
            return null;
        }
        const columns = cells(lines[i + 1]);
        const values = [];
        i += 3;
        while (i < lines.length && isRow(lines[i])) {
            const row = cells(lines[i]);
            if (row.length !== columns.length) {
                return null;
            }
            values.push(row.map((cell) => cell === 'NULL' ? null : cell));
            i++;
        }
        if (!isBorder(lines[i] ?? '')) {
            return null;
        }
        i++;
        sets.push({columns, values});
    }
    return sets.length ? sets : null;
};
