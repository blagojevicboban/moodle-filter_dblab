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
 * What a dblab-v1 configuration means for the SQLite workspace, and the context of its template.
 *
 * @module     filter_dblab/ui/workspace_options-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {DATASET_INDEX, PRESET_GROUPS, langFirst, presetTitleKey} from '../samples-lazy';

const LANGUAGES = ['sql', 'ra', 'fd'];

/** The first query of an editor without a text, by the language of the sample data. */
export const DEFAULT_SQL = {en: 'SELECT * FROM students LIMIT 10;', sr: 'SELECT * FROM ucenici LIMIT 10;'};

/**
 * The options of a configuration, with their defaults.
 *
 * @param {Object} cfg Parsed dblab-v1 configuration
 * @returns {Object}
 */
export const readOptions = (cfg) => {
    const ui = cfg.ui || {};
    const isReadonly = cfg.mode === 'readonly';
    const startLanguage = LANGUAGES.includes(cfg.language) ? cfg.language : 'sql';
    const canSwitch = !isReadonly && ui.allowLanguages !== false;
    const offered = {sql: true, ra: ui.allowAlgebra !== false, fd: ui.allowNormalization !== false};
    return {
        isReadonly,
        isErOnly: cfg.mode === 'er-only',
        showSchemaTree: ui.showSchemaTree !== false,
        showErDiagram: ui.showErDiagram !== false,
        allowStepper: ui.allowStepper !== false,
        allowPlan: ui.allowPlan !== false,
        allowSessions: !isReadonly && ui.allowSessions !== false,
        allowBackup: !isReadonly && ui.allowBackup !== false,
        maxRows: ui.maxRows || 500,
        startLanguage,
        languages: LANGUAGES.filter((l) => l === startLanguage || (canSwitch && offered[l])),
    };
};

/**
 * The context of filter_dblab/workspace.
 *
 * @param {Object} parts
 * @param {string} parts.id Unique id of the workspace
 * @param {Object} parts.cfg Parsed dblab-v1 configuration
 * @param {Object} parts.options Result of readOptions()
 * @param {Object} parts.dataset Entry of the dataset of the block
 * @param {Object[]} parts.presets Presets in the language of the dataset
 * @param {Object<string, string>} parts.strings Localised UI strings
 * @returns {Object}
 */
export const templateContext = ({id, cfg, options, dataset, presets, strings}) => {
    const {languages, startLanguage} = options;
    const offered = presets.filter((p) => languages.includes(p.language || 'sql'));
    return {
        ...options,
        id,
        starterSql: cfg.starterSql || (startLanguage === 'sql' ? DEFAULT_SQL[dataset.lang] : ''),
        showLanguages: languages.length > 1,
        languages: languages.map((l) => ({id: l, [l]: true, selected: l === startLanguage})),
        allowAlgebra: languages.includes('ra'),
        // Writing SQL as algebra needs the SQL editor, so an exercise limited to the algebra does not offer it.
        allowFromSql: languages.includes('sql') && languages.includes('ra'),
        datasets: langFirst(DATASET_INDEX, dataset.lang).map((d) => ({
            id: d.id,
            label: d.lang === dataset.lang ? strings[d.nameKey] || d.id :
                `${strings[d.nameKey] || d.id} (${strings[`datalang_${d.lang}`]})`,
            selected: d.id === dataset.id,
        })),
        presetGroups: PRESET_GROUPS.map((group) => ({
            label: strings[`presetgroup_${group}`],
            presets: offered.filter((p) => p.group === group).map((p) => ({id: p.id, label: strings[presetTitleKey(p.id)]})),
        })).filter((group) => group.presets.length),
    };
};
