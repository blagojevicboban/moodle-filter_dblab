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
 * The view of a query step by step.
 *
 * @module     filter_dblab/ui/stepper_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {renderResultGrid} from './result_grid-lazy';

/**
 * Render interactive step-by-step SQL query execution tabs into the output container.
 *
 * @param {HTMLElement} output Result container
 * @param {Array<Object>} steps Steps returned by buildQuerySteps
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderStepperView = (output, steps, strings) => {
    output.textContent = '';
    if (!steps.length) {
        const info = document.createElement('div');
        info.className = 'alert alert-info py-1 px-2 mb-0 small';
        info.textContent = strings.stepempty;
        output.appendChild(info);
        return;
    }
    const nav = document.createElement('div');
    nav.className = 'btn-group btn-group-sm flex-wrap mb-2';
    const body = document.createElement('div');
    const showStep = (idx) => {
        nav.querySelectorAll('button').forEach((b, i) => {
            b.classList.toggle('btn-primary', i === idx);
            b.classList.toggle('btn-outline-secondary', i !== idx);
        });
        const st = steps[idx];
        body.textContent = '';
        const pre = document.createElement('pre');
        pre.className = 'small dblab-code border rounded p-2 mb-2 font-monospace';
        pre.textContent = st.sql;
        body.appendChild(pre);
        const gridHost = document.createElement('div');
        body.appendChild(gridHost);
        renderResultGrid(gridHost, [st.result], 0, strings);
    };
    steps.forEach((st, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-outline-secondary';
        btn.textContent = `${st.label} (${st.rowCount})`;
        btn.addEventListener('click', () => showStep(idx));
        nav.appendChild(btn);
    });
    output.append(nav, body);
    showStep(0);
};
