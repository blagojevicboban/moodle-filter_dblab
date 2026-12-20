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
 * Renderer of the results of database unit tests.
 *
 * @module     filter_dblab/ui/tests_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Render test results, or the reason the script could not be read.
 *
 * @param {HTMLElement} host Output element
 * @param {Array<Object>} results Results of db_tests.runTests
 * @param {string} error Error of db_tests.parseTests, empty when the script was read
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderTests = (host, results, error, strings) => {
    host.textContent = '';
    const note = document.createElement('div');
    note.className = 'small text-muted mb-1';
    note.textContent = strings.dbtestsnote;
    host.appendChild(note);
    if (error) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger py-1 px-2 mb-0 small';
        alert.setAttribute('role', 'alert');
        alert.textContent = strings['dbtestserr_' + error] || error;
        host.appendChild(alert);
        return;
    }
    const passed = results.filter((r) => r.passed).length;
    const summary = document.createElement('div');
    summary.className = 'fw-bold small mb-1';
    summary.textContent = `${passed} / ${results.length}`;
    host.appendChild(summary);
    const list = document.createElement('ul');
    list.className = 'list-unstyled small mb-0';
    for (const result of results) {
        const item = document.createElement('li');
        const badge = document.createElement('span');
        badge.className = `badge me-2 ${result.passed ? 'bg-success' : 'bg-danger'}`;
        badge.textContent = result.passed ? strings.dbtestspass : strings.dbtestsfail;
        item.append(badge, result.name || '-');
        if (!result.passed) {
            const why = document.createElement('div');
            why.className = 'text-muted ms-4';
            why.textContent = (strings['dbtestsreason_' + result.reason] || result.reason)
                + (result.detail ? ': ' + result.detail : '');
            item.appendChild(why);
        }
        list.appendChild(item);
    }
    host.appendChild(list);
};
