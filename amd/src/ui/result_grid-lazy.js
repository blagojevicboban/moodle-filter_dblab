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
 * Paginated SQL result table renderer with NULL formatting and CSV export.
 *
 * @module     filter_dblab/ui/result_grid-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {downloadFile} from './download-lazy';

const PAGE_SIZE = 25;

/**
 * A number of rows in words, with the plural of the language of the page ("1 row", in Serbian "4 reda", "5 redova").
 *
 * @param {number} count Number of rows
 * @param {Object<string, string>} strings Localised UI strings: rows, rows_one and rows_few
 * @returns {string}
 */
export const rowsLabel = (count, strings) => {
    let form = count === 1 ? 'one' : 'other';
    try {
        form = new Intl.PluralRules(document.documentElement.lang.split(/[-_]/)[0]).select(count);
    } catch (e) {
        // A language the browser does not know keeps the English rule.
    }
    return `${count} ${strings[`rows_${form}`] || strings.rows}`;
};

/**
 * Escape a cell value according to RFC 4180 CSV rules.
 *
 * @param {*} value Cell value
 * @returns {string}
 */
const csvEscape = (value) => {
    if (value === null || value === undefined) {
        return '';
    }
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

/**
 * Trigger a browser download of a result set as a UTF-8 CSV file.
 *
 * @param {{columns: string[], values: Array<Array>}} set Result set
 */
const downloadCsv = (set) => {
    const lines = [set.columns.map(csvEscape).join(',')];
    for (const row of set.values) {
        lines.push(row.map(csvEscape).join(','));
    }
    downloadFile('dblab-result.csv', lines.join('\r\n'), 'text/csv;charset=utf-8');
};

/**
 * Build a DOM table element for a slice of rows.
 *
 * @param {string[]} columns Column names
 * @param {Array<Array>} rows Rows to display
 * @returns {HTMLTableElement}
 */
const buildTable = (columns, rows) => {
    const table = document.createElement('table');
    table.className = 'table table-sm table-bordered table-hover dblab-result-table mb-1';
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const col of columns) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = col;
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const row of rows) {
        const tr = document.createElement('tr');
        for (const cell of row) {
            const td = document.createElement('td');
            if (cell === null || cell === undefined) {
                const span = document.createElement('span');
                span.className = 'dblab-null-val';
                span.textContent = 'NULL';
                td.appendChild(span);
            } else {
                td.textContent = String(cell);
            }
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return table;
};

/**
 * Render a single result set with pagination and CSV export button.
 *
 * @param {{columns: string[], values: Array<Array>, truncated: boolean}} set Result set
 * @param {Object<string, string>} strings Localised UI strings
 * @returns {HTMLElement}
 */
const buildResultSetBlock = (set, strings) => {
    const wrap = document.createElement('div');
    wrap.className = 'dblab-result-set mb-2';
    const total = set.values.length;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    let page = 0;

    const meta = document.createElement('div');
    meta.className = 'd-flex align-items-center justify-content-between small text-muted mb-1';
    const info = document.createElement('span');
    const rowLabel = `${rowsLabel(total, strings)}${set.truncated ? ` (${strings.truncated})` : ''}`;
    info.textContent = rowLabel;
    meta.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'd-flex align-items-center gap-1';

    const csvBtn = document.createElement('button');
    csvBtn.type = 'button';
    csvBtn.className = 'btn btn-link btn-sm p-0 text-decoration-none';
    csvBtn.textContent = strings.exportcsv;
    csvBtn.addEventListener('click', () => downloadCsv(set));
    actions.appendChild(csvBtn);
    meta.appendChild(actions);
    wrap.appendChild(meta);

    const scroll = document.createElement('div');
    scroll.className = 'table-responsive';
    wrap.appendChild(scroll);

    const pager = document.createElement('div');
    pager.className = 'd-flex align-items-center gap-2 small mt-1';

    const renderPage = () => {
        scroll.textContent = '';
        const slice = set.values.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
        scroll.appendChild(buildTable(set.columns, slice));
        if (pages <= 1) {
            return;
        }
        pager.textContent = '';
        const prev = document.createElement('button');
        prev.type = 'button';
        prev.className = 'btn btn-outline-secondary btn-sm py-0 px-2';
        prev.textContent = '<';
        prev.disabled = page === 0;
        prev.addEventListener('click', () => {
            page--;
            renderPage();
        });
        const label = document.createElement('span');
        label.textContent = `${page + 1} / ${pages}`;
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'btn btn-outline-secondary btn-sm py-0 px-2';
        next.textContent = '>';
        next.disabled = page >= pages - 1;
        next.addEventListener('click', () => {
            page++;
            renderPage();
        });
        pager.append(prev, label, next);
    };

    renderPage();
    if (pages > 1) {
        wrap.appendChild(pager);
    }
    return wrap;
};

/**
 * Render SQL execution results or an execution summary into a container.
 *
 * @param {HTMLElement} host Output element
 * @param {Array<Object>} results Result sets from sqlite_runner.exec
 * @param {number} elapsedMs Execution time in milliseconds
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderResultGrid = (host, results, elapsedMs, strings) => {
    host.textContent = '';
    const timing = document.createElement('div');
    timing.className = 'dblab-timing small text-muted mb-1';
    timing.textContent = `${strings.executedin} ${elapsedMs.toFixed(1)} ms`;
    host.appendChild(timing);

    if (!results.length) {
        const ok = document.createElement('div');
        ok.className = 'alert alert-success py-1 px-2 mb-0 small';
        ok.textContent = strings.queryok;
        host.appendChild(ok);
        return;
    }
    for (const set of results) {
        host.appendChild(buildResultSetBlock(set, strings));
    }
};

/**
 * Render a SQL error banner into the output container.
 *
 * @param {HTMLElement} host Output element
 * @param {Error|string} err Error object or message
 */
export const renderError = (host, err) => {
    host.textContent = '';
    const alert = document.createElement('div');
    alert.className = 'alert alert-danger py-1 px-2 mb-0 small font-monospace';
    alert.setAttribute('role', 'alert');
    alert.textContent = err?.message || String(err);
    host.appendChild(alert);
};

/**
 * Render a color-coded visual diff comparing expected and actual SQL result rows.
 *
 * @param {HTMLElement} host Output container
 * @param {{columns: string[], values: Array<Array>}} expected Expected result set
 * @param {{columns: string[], values: Array<Array>}} actual Student result set
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderResultDiff = (host, expected, actual, strings) => {
    host.textContent = '';
    const keyOf = (row) => JSON.stringify(row.map((c) => (c === null ? null : String(c).trim())));
    const expMap = new Map();
    (expected.values || []).forEach((r) => {
        const k = keyOf(r);
        expMap.set(k, (expMap.get(k) || 0) + 1);
    });

    const table = document.createElement('table');
    table.className = 'table table-sm table-bordered dblab-result-table mb-0';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    const statusTh = document.createElement('th');
    statusTh.textContent = strings.diffstatus || 'Diff';
    hr.appendChild(statusTh);
    (expected.columns || []).forEach((c) => {
        const th = document.createElement('th');
        th.textContent = c;
        hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const addRow = (badge, cls, row) => {
        const tr = document.createElement('tr');
        tr.className = cls;
        const btd = document.createElement('td');
        btd.className = 'fw-bold text-center';
        btd.textContent = badge;
        tr.appendChild(btd);
        row.forEach((cell) => {
            const td = document.createElement('td');
            td.textContent = cell === null ? 'NULL' : String(cell);
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    };

    (actual.values || []).forEach((r) => {
        const k = keyOf(r);
        const rem = expMap.get(k) || 0;
        if (rem > 0) {
            expMap.set(k, rem - 1);
            addRow('=', 'table-success', r);
        } else {
            addRow('+', 'table-warning', r);
        }
    });
    (expected.values || []).forEach((r) => {
        const k = keyOf(r);
        const rem = expMap.get(k) || 0;
        if (rem > 0) {
            expMap.set(k, rem - 1);
            addRow('-', 'table-danger', r);
        }
    });

    table.appendChild(tbody);
    const scroll = document.createElement('div');
    scroll.className = 'table-responsive';
    scroll.appendChild(table);
    host.appendChild(scroll);
};
