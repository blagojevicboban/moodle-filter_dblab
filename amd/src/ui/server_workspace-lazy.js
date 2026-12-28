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
 * Workspace of an exercise that runs on the CodeLab runner (MariaDB): an editor, a Run button and the output.
 *
 * @module     filter_dblab/ui/server_workspace-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Ajax from 'core/ajax';
import {get_strings as getStrings} from 'core/str';
import {buildRequest, interpretAnswer, parseResultSets, sendRequest} from '../engine/server_run-lazy';
import {renderResultGrid, renderError} from './result_grid-lazy';

const KEYS = ['mysqleditor', 'mysqlrun', 'mysqlrunning', 'mysqlbusy', 'mysqlnolanguage', 'mysqlnotconfigured',
    'mysqlratelimit', 'mysqltoolarge', 'mysqltime', 'mysqlunavailable', 'mysqlengine', 'runsql',
    'executedin', 'queryok', 'rows', 'rows_few', 'rows_one', 'truncated', 'exportcsv'];

let seq = 0;

/**
 * Mount the workspace of an exercise with engine "mysql".
 *
 * @param {HTMLElement} el Container of the exercise
 * @param {Object} cfg dblab-v1 configuration; setupSql (or customSchemaSql) prepares the database, sql is the start text
 * @param {number} contextid Context of the page (for the web service)
 * @returns {Promise<Object>} what the class view and follow the teacher need (see classlive.js)
 */
export const mountServerWorkspace = async(el, cfg, contextid) => {
    const vals = await getStrings(KEYS.map((key) => ({key, component: 'filter_dblab'})));
    const strings = Object.fromEntries(KEYS.map((key, i) => [key, vals[i]]));
    const id = `dblab-server-${++seq}`;
    const maxRows = Number(cfg.maxRows) > 0 ? Number(cfg.maxRows) : 500;

    const root = document.createElement('div');
    root.className = 'dblab-workspace dblab-server';
    const badge = document.createElement('span');
    badge.className = 'badge bg-secondary badge-secondary text-dark mb-1';
    badge.textContent = strings.mysqlengine;
    const label = document.createElement('label');
    label.className = 'sr-only visually-hidden';
    label.htmlFor = id;
    label.textContent = strings.mysqleditor;
    const textarea = document.createElement('textarea');
    textarea.id = id;
    textarea.className = 'form-control font-monospace mb-2';
    textarea.dataset.region = 'sql-input';
    textarea.rows = 8;
    textarea.spellcheck = false;
    textarea.value = cfg.sql || '';
    const bar = document.createElement('div');
    bar.className = 'mb-2';
    const run = document.createElement('button');
    run.type = 'button';
    run.className = 'btn btn-primary btn-sm';
    run.textContent = strings.mysqlrun;
    // The answer of some questions is read, not run (GRANT and REVOKE): ui.allowRun false leaves only the editor.
    if (cfg.ui?.allowRun !== false) {
        bar.append(run);
    }
    const output = document.createElement('div');
    output.setAttribute('aria-live', 'polite');
    root.append(badge, label, textarea, bar, output);
    el.replaceChildren(root);

    const message = (text, kind) => {
        const box = document.createElement('div');
        box.className = `alert alert-${kind} py-1 px-2 mb-0 small`;
        box.setAttribute('role', kind === 'danger' ? 'alert' : 'status');
        box.textContent = text;
        output.replaceChildren(box);
    };

    const show = (answer, elapsed) => {
        const {kind, text} = interpretAnswer(answer);
        const fixed = {nolanguage: 'mysqlnolanguage', notconfigured: 'mysqlnotconfigured', ratelimit: 'mysqlratelimit',
            toolarge: 'mysqltoolarge', busy: 'mysqlbusy'};
        if (fixed[kind]) {
            message(strings[fixed[kind]], 'warning');
        } else if (kind === 'time') {
            message(`${strings.mysqltime} ${text}`.trim(), 'danger');
        } else if (kind === 'error') {
            renderError(output, text || strings.mysqlunavailable);
        } else if (text.trim() === '') {
            message(strings.queryok, 'success');
        } else {
            const sets = parseResultSets(text);
            if (sets) {
                renderResultGrid(output, sets.map((set) => ({columns: set.columns, truncated: set.values.length > maxRows,
                    values: set.values.slice(0, maxRows)})), elapsed, strings);
            } else {
                // Text which is not a table: as the client printed it.
                const pre = document.createElement('pre');
                pre.className = 'dblab-server-output border rounded p-2 mb-0';
                pre.textContent = text;
                output.replaceChildren(pre);
            }
        }
    };

    const runCode = async() => {
        const request = buildRequest(contextid, cfg.setupSql || cfg.customSchemaSql || '', textarea.value);
        if (!request) {
            message(strings.mysqltoolarge, 'warning');
            return;
        }
        run.disabled = true;
        message(strings.mysqlrunning, 'info');
        const started = performance.now();
        try {
            const answer = await sendRequest(Ajax, request);
            show(answer, performance.now() - started);
        } catch (err) {
            // The web service of tiny_codelab is missing, or the user may not run programs there.
            message(strings.mysqlunavailable, 'danger');
        } finally {
            run.disabled = false;
        }
    };
    run.addEventListener('click', runCode);

    const listeners = [];
    let last = textarea.value;
    textarea.addEventListener('input', () => {
        if (textarea.value !== last) {
            last = textarea.value;
            listeners.forEach((callback) => callback());
        }
    });
    return {
        root,
        editable: cfg.mode !== 'readonly',
        original: JSON.stringify({t: last}),
        getState: () => JSON.stringify({t: textarea.value}),
        onChange: (callback) => listeners.push(callback),
        setState: (json) => {
            textarea.value = JSON.parse(json).t ?? '';
            last = textarea.value;
        },
    };
};
