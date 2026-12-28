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
 * Results of relational algebra expressions: rows, expression tree and SQL translation.
 *
 * @module     filter_dblab/ui/algebra_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {renderResultGrid, rowsLabel} from './result_grid-lazy';

/**
 * Build the list of one level of an expression tree.
 *
 * @param {Array<{label: string, rows: number, children: Array}>} nodes Tree nodes
 * @param {Object<string, string>} strings Localised UI strings
 * @returns {HTMLUListElement}
 */
const buildList = (nodes, strings) => {
    const list = document.createElement('ul');
    list.className = 'dblab-plan-list small mb-1';
    for (const node of nodes) {
        const item = document.createElement('li');
        const label = document.createElement('code');
        label.textContent = node.label;
        const rows = document.createElement('span');
        rows.className = 'badge bg-secondary text-dark ms-2';
        rows.textContent = rowsLabel(node.rows, strings);
        item.append(label, rows);
        if (node.children.length) {
            item.appendChild(buildList(node.children, strings));
        }
        list.appendChild(item);
    }
    return list;
};

/**
 * Render evaluated expressions into the output container.
 *
 * @param {HTMLElement} host Output element
 * @param {Array<{sql: string, result: Object, tree: Object}>} evaluations Results of relalg.evaluate
 * @param {number} elapsedMs Time taken by all the expressions, in milliseconds
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderAlgebra = (host, evaluations, elapsedMs, strings) => {
    host.textContent = '';
    for (const [index, {sql, result, tree}] of evaluations.entries()) {
        const grid = document.createElement('div');
        renderResultGrid(grid, [result], elapsedMs, strings);
        if (index) {
            // One time for the whole run, above the first result.
            grid.querySelector('.dblab-timing').remove();
        }
        const details = document.createElement('details');
        details.className = 'mb-3';
        const summary = document.createElement('summary');
        summary.className = 'small';
        summary.textContent = `${strings.ratree} / ${strings.rasql}`;
        const code = document.createElement('pre');
        code.className = 'small dblab-code border rounded p-2 mb-0 font-monospace dblab-ra-sql';
        code.textContent = sql;
        details.append(summary, buildList([tree], strings), code);
        host.append(grid, details);
    }
};
