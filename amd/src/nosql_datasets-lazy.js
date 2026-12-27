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
 * Built-in datasets of the non-relational models of DBLab: documents (MongoDB), key-value (Redis) and graph
 * (Cypher). A dataset is a script in the language of the model; a reset runs it again on an empty database.
 *
 * @module     filter_dblab/nosql_datasets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NOSQL_DATASETS_SR} from './nosql_datasets_sr-lazy';
import {NOSQL_DATASETS_EN} from './nosql_datasets_en-lazy';

export const NOSQL_MODELS = ['document', 'kv', 'graph'];

export const NOSQL_DATASETS = Object.fromEntries([...NOSQL_DATASETS_SR, ...NOSQL_DATASETS_EN].map((d) => [d.id, d]));

/**
 * @param {string} id Dataset id
 * @returns {Object|null} The dataset, or null
 */
export const getNosqlDataset = (id) => NOSQL_DATASETS[id] || null;

/**
 * @param {string} model "document", "kv" or "graph"
 * @param {string} [lang] Language of the sample data listed first
 * @returns {Array<Object>} The datasets of the model
 */
export const listNosqlDatasets = (model, lang = 'en') => Object.values(NOSQL_DATASETS).filter((d) => d.model === model)
    .sort((a, b) => Number((a.lang || 'sr') !== lang) - Number((b.lang || 'sr') !== lang));
