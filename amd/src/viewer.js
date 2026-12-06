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
 * Entry point that mounts DBLab interactive workspaces onto .dblab-embed containers.
 *
 * @module     filter_dblab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Notification from 'core/notification';
import {mountWorkspace} from './ui/workspace';
import {mountServerWorkspace} from './ui/server_workspace';
import {mountErEditor} from './ui/er_editor';

/**
 * Parse the JSON configuration attached to a DBLab container.
 *
 * @param {HTMLElement} el Container element
 * @returns {Object} Parsed dblab-v1 config
 */
const readConfig = (el) => {
    const raw = el.getAttribute('data-dblab') || el.querySelector('.dblab-config')?.textContent || '{}';
    try {
        return JSON.parse(raw);
    } catch (e) {
        return {};
    }
};

/**
 * Initialise all DBLab embeds on the page.
 *
 * @param {Object} [options={}] Configuration passed from PHP filter
 * @param {string} [options.sqljsBase] Base URL for sql.js WASM files
 * @param {number} [options.contextid] Context of the page, for the exercises that run on the CodeLab runner
 */
export const init = (options = {}) => {
    const sqljsBase = options.sqljsBase || `${window.M?.cfg?.wwwroot || ''}/filter/dblab/thirdparty/sqljs`;
    const nodes = document.querySelectorAll('.dblab-embed, [data-dblab]');
    nodes.forEach((el) => {
        if (el.dataset.dblabMounted === '1') {
            return;
        }
        el.dataset.dblabMounted = '1';
        const cfg = readConfig(el);
        // Engine "er": the editor of a conceptual model (Chen), no database. Engine "mysql": the exercise runs on the
        // CodeLab runner (MariaDB), not in the browser.
        let mounted;
        if (cfg.engine === 'er') {
            mounted = mountErEditor(el, cfg);
        } else if (cfg.engine === 'mysql') {
            mounted = mountServerWorkspace(el, cfg, Number(options.contextid) || 0);
        } else {
            mounted = mountWorkspace(el, cfg, sqljsBase);
        }
        mounted.catch(Notification.exception);
    });
};
