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
 * The connections of the SQLite workspace: session A is the database itself, session B a second connection to the same
 * database, opened on demand. Each session has its own text and output.
 *
 * @module     filter_dblab/ui/sessions-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Create the sessions over a database.
 *
 * @param {Object} parts
 * @param {Object} parts.db The database
 * @param {HTMLElement} parts.el Container of the workspace
 * @param {?HTMLTextAreaElement} parts.textarea The editor
 * @param {?HTMLElement} parts.output The results
 * @param {Function} parts.onSwitch Called when another connection is shown
 * @param {Function} parts.onError Called with an error of the database
 * @param {Object} parts.guard The guard which mirrors the connections (sql_guard)
 * @returns {Object}
 */
export const createSessions = ({db: first, el, textarea, output, onSwitch, onError, guard}) => {
    const bar = el.querySelector('[data-region="session-bar"]');
    const button = el.querySelector('[data-action="toggle-sessions"]');
    const badge = el.querySelector('[data-region="tx-badge"]');
    const drafts = [null, null];
    const outputs = [[], []];
    let db = first;
    let second = null;
    let active = 0;

    const connection = () => active === 1 ? second : db;

    const sync = () => {
        const open = [db, second].map((c) => Boolean(c) && c.inTransaction());
        badge?.classList.toggle('d-none', !open[active]);
        bar?.querySelectorAll('[data-session]').forEach((btn) => {
            const index = Number(btn.dataset.session);
            btn.classList.toggle('btn-primary', index === active);
            btn.classList.toggle('btn-outline-secondary', index !== active);
            btn.setAttribute('aria-pressed', String(index === active));
            btn.querySelector('[data-region="session-tx"]').classList.toggle('d-none', !open[index]);
        });
    };

    const show = (index) => {
        if (index === active || !textarea || !output) {
            return;
        }
        drafts[active] = textarea.value;
        outputs[active] = [...output.childNodes];
        active = index;
        textarea.value = drafts[active] ?? textarea.value;
        output.replaceChildren(...outputs[active]);
        onSwitch();
    };

    const closeSecond = () => {
        show(0);
        if (second) {
            second.close();
            guard.note('closeSession');
        }
        second = null;
        drafts[1] = null;
        outputs[1] = [];
        bar?.classList.add('d-none');
        button?.setAttribute('aria-pressed', 'false');
    };

    button?.addEventListener('click', () => {
        if (second) {
            closeSecond();
            onSwitch();
            return;
        }
        try {
            second = db.openSession();
            guard.note('openSession');
        } catch (err) {
            onError(err);
            return;
        }
        bar.classList.remove('d-none');
        button.setAttribute('aria-pressed', 'true');
        sync();
    });
    bar?.querySelectorAll('[data-session]').forEach((btn) => {
        btn.addEventListener('click', () => show(Number(btn.dataset.session)));
    });

    return {
        connection,
        active: () => active,
        sync,
        closeSecond,
        replace: (next, seed) => {
            closeSecond();
            db.close();
            db = next;
            guard.reset(seed);
        },
    };
};
