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
 * Language strings of the SQLite workspace.
 *
 * @module     filter_dblab/ui/workspace_strings-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import {stringKeysOf} from '../samples-lazy';

let cachedStrings = null;

/**
 * Load localised UI strings for the DBLab workspace once.
 *
 * The titles of the presets are the same strings in both languages of the sample data.
 *
 * @param {Object[]} presets Presets whose titles are needed
 * @returns {Promise<Object<string, string>>}
 */
export const loadStrings = async(presets) => {
    if (!cachedStrings) {
        const keys = [
            'dataset_biblioteka', 'dataset_bolnica', 'dataset_filmovi', 'dataset_kompanija', 'dataset_prodavnica',
            'dataset_skola', 'diffstatus', 'erdiagram', 'executedin', 'exitfullscreen', 'exportcsv', 'fdall3nf',
            'fdassumed', 'fdbcnf', 'fdclosure', 'fdcover', 'fdcovers', 'fddecomposition', 'fderr_decomposition',
            'fderr_dependency', 'fderr_relation', 'fderr_toolarge', 'fderr_unknownattr', 'fdform', 'fdkeys',
            'fdlossless', 'fdlost', 'fdno', 'fdnone', 'fdpartial', 'fdpreserved', 'fdtransitive', 'fdyes', 'fdyours',
            'fullscreen', 'importdone', 'importfailed', 'importtoolarge', 'indexes', 'lockedhint', 'notables',
            'theme_contrast', 'theme_dark', 'theme_light', 'toggletheme',
            'dbtests', 'dbtestsnote', 'dbtestspass', 'dbtestsfail', 'dbtestserr_check', 'dbtestserr_empty',
            'dbtestserr_rows', 'dbtestsreason_check', 'dbtestsreason_error', 'dbtestsreason_noerror', 'dbtestsreason_rows',
            'ormclasses', 'ormcolumn', 'ormdesc', 'ormerr_condition', 'ormerr_include', 'ormerr_order', 'ormerr_table',
            'ormerr_value', 'ormnavigations', 'ormnplus', 'ormoperator', 'ormorder', 'ormquery', 'ormtable', 'ormvalue',
            'plancovering', 'planempty', 'plannote', 'planscan', 'plansearch', 'planstatement', 'plansteps', 'plantemp',
            'datalang_en', 'datalang_sr', 'presetgroup_bp2', 'presetgroup_bp3', 'presetselect', 'queryok',
            'queryrunning', 'querytimeout',
            'raerr_ambiguous', 'raerr_condition', 'raerr_degree', 'raerr_division', 'raerr_duplicate', 'raerr_empty',
            'raerr_rename', 'raerr_syntax', 'raerr_toolong', 'raerr_unknownattr', 'raerr_unknownrel',
            'raerr_unsupported', 'rasql', 'ratree', 'resetdb', 'rows', 'rows_few', 'rows_one', 'runsql', 'schematables',
            'sqleditor', 'stepempty', 'stepsql', 'toolbar', 'transactionopen', 'triggers', 'truncated', 'views',
            ...stringKeysOf(presets),
        ];
        const vals = await getStrings(keys.map((key) => ({key, component: 'filter_dblab'})));
        cachedStrings = {};
        keys.forEach((k, i) => {
            cachedStrings[k] = vals[i];
        });
    }
    return cachedStrings;
};
