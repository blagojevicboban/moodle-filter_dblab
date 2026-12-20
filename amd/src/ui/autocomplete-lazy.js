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
 * Lightweight schema-aware SQL autocomplete for the DBLab textarea editor.
 *
 * @module     filter_dblab/ui/autocomplete-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const SQL_KEYWORDS = [
    'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE',
    'IS NULL', 'IS NOT NULL', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
    'JOIN', 'INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'ON', 'GROUP BY', 'HAVING',
    'UNION', 'UNION ALL', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
    'CREATE TABLE', 'CREATE VIEW', 'DROP TABLE', 'ALTER TABLE',
    'PRIMARY KEY', 'AUTOINCREMENT', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL', 'UNIQUE', 'CHECK', 'DEFAULT',
    'COUNT(', 'SUM(', 'AVG(', 'MIN(', 'MAX(', 'ROUND(', 'COALESCE(', 'CASE WHEN',
];

/**
 * Extract the token immediately before the cursor, including an optional table. prefix.
 *
 * @param {string} text Full textarea content
 * @param {number} pos Cursor index
 * @returns {{prefix: string, tableRef: string, start: number}}
 */
const readTokenBeforeCursor = (text, pos) => {
    const before = text.slice(0, pos);
    const match = before.match(/([A-Za-z_][A-Za-z0-9_]*\.)?([A-Za-z_][A-Za-z0-9_]*)?$/);
    if (!match || !match[0]) {
        return {prefix: '', tableRef: '', start: pos};
    }
    const tableRef = match[1] ? match[1].slice(0, -1) : '';
    const prefix = match[2] || '';
    return {prefix, tableRef, start: pos - prefix.length};
};

/**
 * Compute ranked completion items for the current schema and prefix.
 *
 * @param {{tables: Array<Object>}} schema Live schema from introspectDatabase
 * @param {string} tableRef Optional qualifier before dot
 * @param {string} prefix Current word prefix
 * @returns {Array<{label: string, kind: string}>}
 */
const buildCandidates = (schema, tableRef, prefix) => {
    const low = prefix.toLowerCase();
    const out = [];
    const seen = new Set();
    const add = (label, kind) => {
        const key = `${kind}:${label.toLowerCase()}`;
        if (!seen.has(key) && label.toLowerCase().startsWith(low)) {
            seen.add(key);
            out.push({label, kind});
        }
    };

    const tables = schema?.tables || [];
    if (tableRef) {
        const t = tables.find((tbl) => tbl.name.toLowerCase() === tableRef.toLowerCase());
        if (t) {
            t.columns.forEach((c) => add(c.name, 'col'));
        }
        return out.slice(0, 12);
    }

    tables.forEach((t) => add(t.name, 'tbl'));
    tables.forEach((t) => t.columns.forEach((c) => add(c.name, 'col')));
    if (!schema?.noKeywords) {
        SQL_KEYWORDS.forEach((kw) => add(kw, 'kw'));
    }
    return out.slice(0, 12);
};

/**
 * Attach schema-aware autocomplete dropdown to a SQL textarea.
 *
 * @param {HTMLTextAreaElement} textarea Target SQL editor
 * @param {HTMLElement} listHost Container element for the dropdown list
 * @param {Function} getSchema Returns current live schema object
 * @param {?Function} provider Optional (text, cursor) => {start, trigger, items}; replaces the SQL candidates
 *                    (used by the NoSQL editors, see nosql_complete.js)
 */
export const attachAutocomplete = (textarea, listHost, getSchema, provider = null) => {
    let items = [];
    let activeIdx = 0;
    let tokenStart = 0;

    const close = () => {
        items = [];
        listHost.classList.add('d-none');
        listHost.textContent = '';
    };

    const applyItem = (item) => {
        const pos = textarea.selectionStart;
        const val = textarea.value;
        textarea.value = val.slice(0, tokenStart) + item.label + val.slice(pos);
        const nextPos = tokenStart + item.label.length;
        textarea.setSelectionRange(nextPos, nextPos);
        textarea.focus();
        close();
    };

    const renderList = () => {
        listHost.textContent = '';
        if (!items.length) {
            listHost.classList.add('d-none');
            return;
        }
        listHost.classList.remove('d-none');
        items.forEach((item, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `dblab-ac-item${idx === activeIdx ? ' active' : ''}`;
            const label = document.createElement('span');
            label.textContent = item.label;
            const kind = document.createElement('span');
            kind.className = 'dblab-ac-kind';
            kind.textContent = item.kind;
            btn.append(label, kind);
            btn.addEventListener('mousedown', (ev) => {
                ev.preventDefault();
                applyItem(item);
            });
            listHost.appendChild(btn);
        });
    };

    const refresh = (force = false) => {
        if (provider) {
            const found = provider(textarea.value, textarea.selectionStart);
            tokenStart = found.start;
            if (!force && !found.trigger && textarea.selectionStart - found.start < 2) {
                close();
                return;
            }
            items = found.items;
            activeIdx = 0;
            renderList();
            return;
        }
        const {prefix, tableRef, start} = readTokenBeforeCursor(textarea.value, textarea.selectionStart);
        tokenStart = start;
        if (!force && !tableRef && prefix.length < 2) {
            close();
            return;
        }
        items = buildCandidates(getSchema(), tableRef, prefix);
        activeIdx = 0;
        renderList();
    };

    textarea.addEventListener('input', () => refresh(false));
    textarea.addEventListener('blur', () => window.setTimeout(close, 150));
    textarea.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.code === 'Space') {
            ev.preventDefault();
            refresh(true);
            return;
        }
        if (!items.length) {
            return;
        }
        if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            activeIdx = (activeIdx + 1) % items.length;
            renderList();
        } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            activeIdx = (activeIdx - 1 + items.length) % items.length;
            renderList();
        } else if ((ev.key === 'Tab' || ev.key === 'Enter') && !ev.ctrlKey && !ev.metaKey) {
            ev.preventDefault();
            applyItem(items[activeIdx]);
        } else if (ev.key === 'Escape') {
            ev.preventDefault();
            close();
        }
    });
};
