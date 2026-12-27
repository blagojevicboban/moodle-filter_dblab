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
 * The live schema tree of the SQLite workspace, whose names are inserted into the editor.
 *
 * @module     filter_dblab/ui/schema_tree-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Insert text at the current cursor position in a textarea.
 *
 * @param {HTMLTextAreaElement} textarea Target editor
 * @param {string} snippet Text to insert
 */
export const insertAtCursor = (textarea, snippet) => {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    const next = start + snippet.length;
    textarea.setSelectionRange(next, next);
    textarea.focus();
    textarea.dispatchEvent(new Event('change'));
};

/**
 * Render the live schema tree (tables, row counts, PK/FK badges, columns) into the sidebar.
 *
 * @param {HTMLElement} host Sidebar container
 * @param {{tables: Array<Object>, views: Array<string>}} schema Introspected schema
 * @param {HTMLTextAreaElement} textarea Editor to insert clicked identifiers into
 * @param {Object<string, string>} strings Localised strings
 */
export const renderSchemaTree = (host, schema, textarea, strings) => {
    host.textContent = '';
    if (!schema.tables.length) {
        const empty = document.createElement('p');
        empty.className = 'text-muted small mb-0 p-2';
        empty.textContent = strings.notables;
        host.appendChild(empty);
        return;
    }

    for (const table of schema.tables) {
        const card = document.createElement('div');
        card.className = 'dblab-schema-table mb-2';

        const header = document.createElement('button');
        header.type = 'button';
        header.className = 'dblab-schema-tname btn btn-link btn-sm p-0 text-start fw-semibold';
        header.textContent = `${table.name} (${table.rowCount})`;
        header.addEventListener('click', () => insertAtCursor(textarea, table.name));
        card.appendChild(header);

        const list = document.createElement('ul');
        list.className = 'list-unstyled mb-0 ps-2 small';
        for (const col of table.columns) {
            const li = document.createElement('li');
            li.className = 'dblab-schema-col d-flex align-items-center justify-content-between gap-1';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-link btn-sm p-0 dblab-schema-col text-decoration-none font-monospace';
            btn.textContent = col.name;
            btn.addEventListener('click', () => insertAtCursor(textarea, col.name));
            li.appendChild(btn);

            const badges = document.createElement('span');
            badges.className = 'dblab-schema-meta text-muted';
            const tags = [];
            if (col.pk) {
                tags.push('PK');
            }
            if (col.fk) {
                tags.push(`FK->${col.fk.table}`);
            }
            tags.push(col.type);
            badges.textContent = tags.join(' ');
            li.appendChild(badges);
            list.appendChild(li);
        }
        card.appendChild(list);
        host.appendChild(card);
    }

    for (const [label, names] of [
        [strings.views, schema.views], [strings.indexes, schema.indexes], [strings.triggers, schema.triggers],
    ]) {
        if (names.length) {
            const line = document.createElement('div');
            line.className = 'small fw-semibold text-muted mt-2 text-break';
            line.textContent = `${label}: ${names.join(', ')}`;
            host.appendChild(line);
        }
    }
};
