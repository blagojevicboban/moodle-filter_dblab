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
 * Presets of the non-relational models of DBLab (the elective "Nerelacione baze podataka"): documents with the syntax of
 * MongoDB, key-value with the commands of Redis and graph with Cypher. The titles are texts of the language files
 * (nosqlpreset_<id>).
 *
 * @module     filter_dblab/nosql_presets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NOSQL_PRESETS_SR} from './nosql_presets_sr-lazy';
import {NOSQL_PRESETS_EN} from './nosql_presets_en-lazy';
import {nosqlPresetTitleKey} from './samples-lazy';

export {nosqlPresetTitleKey};

export const NOSQL_PRESETS = [...NOSQL_PRESETS_SR, ...NOSQL_PRESETS_EN];

/**
 * @param {string} id Preset id
 * @returns {Object|null} The preset, or null
 */
export const getNosqlPreset = (id) => NOSQL_PRESETS.find((p) => p.id === id) || null;

/**
 * @param {string} model "document", "kv" or "graph"
 * @param {string} [lang] "en" or "sr", or nothing for both
 * @returns {Array<Object>} The presets of the model
 */
export const nosqlPresetsOf = (model, lang = null) => NOSQL_PRESETS
    .filter((p) => p.model === model && (!lang || (p.lang || 'sr') === lang));
