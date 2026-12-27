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
 * Renderer of query plans as nested lists.
 *
 * @module     filter_dblab/ui/plan_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const BADGES = {
    scan: ['planscan', 'bg-warning text-dark'],
    search: ['plansearch', 'bg-success'],
    covering: ['plancovering', 'bg-success'],
    temp: ['plantemp', 'bg-info text-dark'],
};

/**
 * Build the list of one level of a plan tree.
 *
 * @param {Array<Object>} nodes Plan nodes
 * @param {Object<string, string>} strings Localised UI strings
 * @param {boolean} root True for the top level, which gets the name of the list
 * @returns {HTMLUListElement}
 */
const buildList = (nodes, strings, root = false) => {
    const list = document.createElement('ul');
    list.className = 'dblab-plan-list small mb-1';
    list.setAttribute('role', root ? 'tree' : 'group');
    if (root) {
        list.setAttribute('aria-label', strings.plansteps);
    }
    for (const node of nodes) {
        const item = document.createElement('li');
        item.setAttribute('role', 'treeitem');
        if (BADGES[node.kind]) {
            const [key, classes] = BADGES[node.kind];
            const badge = document.createElement('span');
            badge.className = `badge ${classes} me-2`;
            badge.textContent = strings[key];
            item.appendChild(badge);
        }
        const detail = document.createElement('code');
        detail.textContent = node.detail;
        item.appendChild(detail);
        if (node.children.length) {
            item.appendChild(buildList(node.children, strings));
        }
        list.appendChild(item);
    }
    return list;
};

/**
 * Render the plans of the queries of a script into the output container.
 *
 * @param {HTMLElement} host Output element
 * @param {Array<{sql: string, tree: Array}>} plans Plans from query_plan.explainScript
 * @param {Error|null} error Error which stopped the script
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderPlans = (host, plans, error, strings) => {
    host.textContent = '';
    host.setAttribute('aria-live', 'polite');
    const note = document.createElement('div');
    note.className = 'small text-muted mb-1';
    note.textContent = plans.length || error ? strings.plannote : strings.planempty;
    host.appendChild(note);
    for (const plan of plans) {
        const sql = document.createElement('pre');
        sql.className = 'small dblab-code border rounded p-2 mb-1 font-monospace';
        sql.textContent = plan.sql;
        // A long statement scrolls sideways: let the keyboard reach it.
        sql.tabIndex = 0;
        sql.setAttribute('aria-label', strings.planstatement);
        host.append(sql, buildList(plan.tree, strings, true));
    }
    if (error) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger py-1 px-2 mb-0 small font-monospace';
        alert.setAttribute('role', 'alert');
        alert.textContent = error.message || String(error);
        host.appendChild(alert);
    }
};
