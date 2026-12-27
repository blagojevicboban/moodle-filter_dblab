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
 * Mount one container.
 *
 * @param {HTMLElement} el Container element
 * @param {Object} cfg Parsed dblab-v1 config
 * @param {string} sqljsBase Base URL for sql.js WASM files
 * @param {number} contextid Context of the page
 * @returns {Promise<Object>} the adapter of the class view and follow the teacher (see classlive.js)
 */
const mountOne = async(el, cfg, sqljsBase, contextid) => {
    // Engine "er": the editor of a conceptual model (Chen), no database. Engine "mysql": the exercise runs on the
    // CodeLab runner (MariaDB), not in the browser. Engine "nosql": documents, key-value or graph, in the browser.
    if (cfg.engine === 'er') {
        const {mountErEditor} = await import('filter_dblab/ui/er_editor-lazy');
        return mountErEditor(el, cfg);
    }
    if (cfg.engine === 'nosql') {
        const {mountNosqlWorkspace} = await import('filter_dblab/ui/nosql_workspace-lazy');
        return mountNosqlWorkspace(el, cfg);
    }
    if (cfg.engine === 'mysql') {
        const {mountServerWorkspace} = await import('filter_dblab/ui/server_workspace-lazy');
        return mountServerWorkspace(el, cfg, contextid);
    }
    const {mountWorkspace} = await import('filter_dblab/ui/workspace-lazy');
    return mountWorkspace(el, cfg, sqljsBase);
};

/**
 * What the class view needs to show one copy of the work, read only, in another container.
 *
 * @param {Object} cfg Parsed dblab-v1 config of the exercise
 * @param {string} sqljsBase Base URL for sql.js WASM files
 * @param {number} contextid Context of the page
 * @returns {Function} (element, json) => the mounted copy
 */
const copyMounter = (cfg, sqljsBase, contextid) => (element, json) => {
    const state = JSON.parse(json);
    const copy = {...cfg, mode: 'readonly', ui: {...cfg.ui, allowSessions: false, allowBackup: false}};
    if (cfg.engine === 'er') {
        copy.model = state;
    } else {
        copy.starterSql = state.t ?? '';
        copy.sql = copy.starterSql;
        if (state.d) {
            copy.dataset = state.d;
        }
        if (state.l) {
            copy.language = state.l;
        }
    }
    return mountOne(element, copy, sqljsBase, contextid);
};

/**
 * Initialise all DBLab embeds on the page.
 *
 * @param {Object} [options={}] Configuration passed from PHP filter
 * @param {string} [options.sqljsBase] Base URL for sql.js WASM files
 * @param {number} [options.contextid] Context of the page, for the exercises that run on the CodeLab runner
 * @param {string} [options.datalang] Language of the sample data of the site, "en" or "sr"
 * @param {Object} [options.work] The class view and follow the teacher: {contextid, share, view, broadcast, follow}
 */
export const init = (options = {}) => {
    const sqljsBase = options.sqljsBase || `${window.M?.cfg?.wwwroot || ''}/filter/dblab/thirdparty/sqljs`;
    const contextid = Number(options.contextid) || 0;
    const work = options.work || null;
    const nodes = document.querySelectorAll('.dblab-embed, [data-dblab]');
    nodes.forEach((el) => {
        if (el.dataset.dblabMounted === '1') {
            return;
        }
        el.dataset.dblabMounted = '1';
        const cfg = {...readConfig(el), datalang: options.datalang === 'sr' ? 'sr' : 'en'};
        mountOne(el, cfg, sqljsBase, contextid).then(async(adapter) => {
            // A workspace which only shows a model or a script (no editor) has no work to share.
            if (work && work.contextid && adapter && adapter.getState) {
                adapter.mount = copyMounter(cfg, sqljsBase, contextid);
                const {attach} = await import('filter_dblab/classlive-lazy');
                return attach({adapter, work});
            }
            return null;
        }).catch(Notification.exception);
    });
};
