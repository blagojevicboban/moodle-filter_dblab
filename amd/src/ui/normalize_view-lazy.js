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
 * Analysis of a relation and its functional dependencies.
 *
 * @module     filter_dblab/ui/normalize_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

// Sets of attributes are bit masks, so bit operators are the plain way to write them here.
/* eslint-disable no-bitwise */

import {checkDecomposition, closure, decompose, minimalCover, normalForm, setText} from '../engine/normalize-lazy';

/**
 * Create an element with a class and a text.
 *
 * @param {string} tag Tag name
 * @param {string} className Classes
 * @param {string} [text=''] Text content
 * @returns {HTMLElement}
 */
const element = (tag, className, text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
};

/**
 * Render the analysis of a problem into the output container.
 *
 * @param {HTMLElement} host Output element
 * @param {Object} problem Result of normalize.parseProblem
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderAnalysis = (host, problem, strings) => {
    const {name, attributes, dependencies, closures, decomposition} = problem;
    const all = (1 << attributes.length) - 1;
    const set = (mask) => `{${setText(attributes, mask)}}`;
    const arrow = (d) => `${setText(attributes, d.left)} → ${setText(attributes, d.right)}`;
    const relation = (mask, index) => `R${index + 1}(${setText(attributes, mask)})`;
    host.textContent = '';
    const box = element('div', 'dblab-fd small');
    const section = (title, lines) => {
        box.appendChild(element('div', 'fw-semibold mt-2', title));
        const list = element('ul', 'dblab-plan-list mb-0');
        for (const line of lines.length ? lines : [strings.fdnone]) {
            const item = element('li', '');
            item.appendChild(element('code', '', line));
            list.appendChild(item);
        }
        box.appendChild(list);
    };
    const answer = (title, value) => {
        const line = element('div', '', `${title}: `);
        line.appendChild(element('span', `badge ${value ? 'bg-success' : 'bg-danger'}`, value ? strings.fdyes : strings.fdno));
        box.appendChild(line);
    };

    box.appendChild(element('div', 'font-monospace', `${name}(${attributes.join(', ')})`));
    if (closures.length) {
        section(strings.fdclosure, closures.map((c) => `${set(c)}+ = ${set(closure(c, dependencies))}`));
    }
    const analysis = normalForm(all, dependencies);
    section(strings.fdkeys, analysis.keys.map(set));
    section(strings.fdcover, minimalCover(dependencies).map(arrow));

    const formLine = element('div', 'fw-semibold mt-2', `${strings.fdform}: `);
    formLine.appendChild(element('span', 'badge bg-primary', analysis.form));
    box.append(formLine, element('div', 'text-muted', strings.fdassumed));
    if (analysis.partial.length) {
        section(strings.fdpartial, analysis.partial.map(arrow));
    }
    if (analysis.transitive.length) {
        section(strings.fdtransitive, analysis.transitive.map(arrow));
    }
    if (analysis.form === '3NF') {
        section(strings.fdbcnf, analysis.bcnf.map(arrow));
    }
    if (analysis.form === '1NF' || analysis.form === '2NF') {
        section(strings.fddecomposition, decompose(all, dependencies).map(relation));
    }

    if (decomposition) {
        const check = checkDecomposition(attributes.length, decomposition, dependencies);
        section(strings.fdyours, decomposition.map((part, i) => `${relation(part, i)}: ${check.forms[i]}`));
        answer(strings.fdcovers, check.covers);
        answer(strings.fdlossless, check.lossless);
        answer(strings.fdpreserved, !check.lost.length);
        answer(strings.fdall3nf, check.is3nf);
        if (check.lost.length) {
            section(strings.fdlost, check.lost.map(arrow));
        }
    }
    host.appendChild(box);
};
