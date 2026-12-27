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
 * All presets of the SQLite lab and of the ER editor, in both languages.
 * What needs one language only takes it from samples-lazy.
 *
 * @module     filter_dblab/presets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {PRESETS_SR} from './presets_sr-lazy';
import {PRESETS_EN} from './presets_en-lazy';
import {PRESET_GROUPS, presetTaskKey, presetTitleKey, stringKeysOf} from './samples-lazy';

export {PRESET_GROUPS, presetTaskKey, presetTitleKey};

export const PRESETS = [...PRESETS_SR, ...PRESETS_EN];

/**
 * Find a preset by its identifier.
 *
 * @param {string} id Preset id
 * @returns {Object|null}
 */
export const getPreset = (id) => PRESETS.find((p) => p.id === id) || null;

/**
 * Keys of the language strings of the presets: the title of every preset and the task of every ER preset.
 *
 * @returns {string[]}
 */
export const presetStringKeys = () => stringKeysOf(PRESETS);

/**
 * @param {string} lang "en" or "sr"
 * @returns {Object[]} The presets whose sample data is in this language
 */
export const presetsOfLang = (lang) => PRESETS.filter((p) => (p.lang || 'sr') === lang);
