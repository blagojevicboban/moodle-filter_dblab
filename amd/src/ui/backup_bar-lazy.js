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
 * The bar for the export and import of the database of the SQLite workspace.
 *
 * @module     filter_dblab/ui/backup_bar-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {createDatabase} from '../engine/sqlite_runner-lazy';
import {dumpSql, isSqliteFile, MAX_IMPORT_BYTES} from '../engine/backup-lazy';
import {downloadFile} from './download-lazy';

/**
 * Make the buttons of the bar work.
 *
 * @param {Object} parts
 * @param {HTMLElement} parts.el Container of the workspace
 * @param {string} parts.sqljsBase Base URL to thirdparty/sqljs
 * @param {Object<string, string>} parts.strings Localised UI strings
 * @param {Function} parts.connection Returns the connection in use
 * @param {Function} parts.replaceDatabase Called with an imported database and what it was created from
 * @param {Function} parts.showMessage Called with a text and its kind
 * @param {Function} parts.showError Called with an error
 * @returns {{hide: Function}}
 */
export const attachBackupBar = ({el, sqljsBase, strings, connection, replaceDatabase, showMessage, showError}) => {
    const button = el.querySelector('[data-action="toggle-backup"]');
    const bar = el.querySelector('[data-region="backup-bar"]');
    const input = el.querySelector('[data-region="import-file"]');

    const exportDatabase = (format) => {
        try {
            if (connection().inTransaction()) {
                showMessage(strings.transactionopen, 'warning');
            } else if (format === 'sql') {
                downloadFile('dblab-backup.sql', dumpSql(connection()), 'application/sql;charset=utf-8');
            } else {
                downloadFile('dblab-backup.sqlite', connection().exportBytes(), 'application/vnd.sqlite3');
            }
        } catch (err) {
            showError(err);
        }
    };

    const importDatabase = async(file) => {
        if (file.size > MAX_IMPORT_BYTES) {
            showMessage(strings.importtoolarge, 'danger');
            return;
        }
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const seed = isSqliteFile(bytes) ? bytes : new TextDecoder().decode(bytes);
            replaceDatabase(await createDatabase(sqljsBase, seed), seed);
            showMessage(strings.importdone);
        } catch (err) {
            // The current database stays when the file cannot be read.
            showMessage(`${strings.importfailed} ${err?.message || err}`, 'danger');
        }
    };

    button?.addEventListener('click', () => {
        const hidden = bar.classList.toggle('d-none');
        button.setAttribute('aria-pressed', String(!hidden));
    });
    el.querySelector('[data-action="export-sql"]')?.addEventListener('click', () => exportDatabase('sql'));
    el.querySelector('[data-action="export-file"]')?.addEventListener('click', () => exportDatabase('sqlite'));
    el.querySelector('[data-action="import"]')?.addEventListener('click', () => input.click());
    input?.addEventListener('change', async() => {
        const file = input.files[0];
        input.value = '';
        if (file) {
            await importDatabase(file);
        }
    });

    return {
        hide: () => {
            bar?.classList.add('d-none');
            button?.setAttribute('aria-pressed', 'false');
        },
    };
};
