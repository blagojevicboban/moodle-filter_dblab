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
 * All built-in SQLite datasets of DBLab, in both languages (school, library, store, company, movies, hospital).
 * What needs one language only takes it from samples-lazy.
 *
 * @module     filter_dblab/datasets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {DATASETS_SR} from './datasets_sr-lazy';
import {DATASETS_EN} from './datasets_en-lazy';
import {DEFAULT_DATASETS, datasetLang} from './samples-lazy';

export {DEFAULT_DATASETS, datasetLang};

export const DATASETS = Object.fromEntries([...DATASETS_SR, ...DATASETS_EN].map((d) => [d.id, d]));

/**
 * Resolve a built-in dataset by id, defaulting to the one of the language when unknown.
 *
 * @param {string} id Dataset identifier
 * @param {string} [lang] Language of the sample data of the site
 * @returns {{id: string, nameKey: string, sql: string}}
 */
export const getDataset = (id, lang = 'sr') => DATASETS[id] || DATASETS[DEFAULT_DATASETS[lang] || 'skola'];

/**
 * List all available built-in datasets, those of one language first.
 *
 * @param {string} [lang] Language of the sample data listed first
 * @returns {Array<{id: string, nameKey: string, sql: string}>}
 */
export const listDatasets = (lang = 'en') => Object.values(DATASETS)
    .sort((a, b) => Number(datasetLang(a) !== lang) - Number(datasetLang(b) !== lang));
