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
 * The sample data of DBLab by language: a light list of all datasets, and the scripts and presets of one language when they
 * are needed. A page of an English site does not download the Serbian data, and the other way round; a dataset of the
 * other language is downloaded when somebody chooses it.
 *
 * @module     filter_dblab/samples-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** All SQLite datasets without their scripts. */
export const DATASET_INDEX = [
    {id: 'skola', nameKey: 'dataset_skola', lang: 'sr'},
    {id: 'biblioteka', nameKey: 'dataset_biblioteka', lang: 'sr'},
    {id: 'prodavnica', nameKey: 'dataset_prodavnica', lang: 'sr'},
    {id: 'kompanija', nameKey: 'dataset_kompanija', lang: 'sr'},
    {id: 'filmovi', nameKey: 'dataset_filmovi', lang: 'sr'},
    {id: 'bolnica', nameKey: 'dataset_bolnica', lang: 'sr'},
    {id: 'school', nameKey: 'dataset_skola', lang: 'en'},
    {id: 'library', nameKey: 'dataset_biblioteka', lang: 'en'},
    {id: 'store', nameKey: 'dataset_prodavnica', lang: 'en'},
    {id: 'company', nameKey: 'dataset_kompanija', lang: 'en'},
    {id: 'movies', nameKey: 'dataset_filmovi', lang: 'en'},
    {id: 'hospital', nameKey: 'dataset_bolnica', lang: 'en'},
];

/** All non-relational datasets without their scripts. */
export const NOSQL_DATASET_INDEX = [
    {id: 'skola_doc', model: 'document', nameKey: 'dataset_skola_doc', lang: 'sr'},
    {id: 'prodavnica_doc', model: 'document', nameKey: 'dataset_prodavnica_doc', lang: 'sr'},
    {id: 'blog_doc', model: 'document', nameKey: 'dataset_blog_doc', lang: 'sr'},
    {id: 'kes_sesije', model: 'kv', nameKey: 'dataset_kes_sesije', lang: 'sr'},
    {id: 'rang_lista', model: 'kv', nameKey: 'dataset_rang_lista', lang: 'sr'},
    {id: 'korpa', model: 'kv', nameKey: 'dataset_korpa', lang: 'sr'},
    {id: 'drustvena_mreza', model: 'graph', nameKey: 'dataset_drustvena_mreza', lang: 'sr'},
    {id: 'filmovi_graf', model: 'graph', nameKey: 'dataset_filmovi_graf', lang: 'sr'},
    {id: 'saobracaj', model: 'graph', nameKey: 'dataset_saobracaj', lang: 'sr'},
    {id: 'school_doc', model: 'document', nameKey: 'dataset_skola_doc', lang: 'en'},
    {id: 'store_doc', model: 'document', nameKey: 'dataset_prodavnica_doc', lang: 'en'},
    {id: 'blog_en_doc', model: 'document', nameKey: 'dataset_blog_doc', lang: 'en'},
    {id: 'session_cache', model: 'kv', nameKey: 'dataset_kes_sesije', lang: 'en'},
    {id: 'leaderboard', model: 'kv', nameKey: 'dataset_rang_lista', lang: 'en'},
    {id: 'shopping_cart', model: 'kv', nameKey: 'dataset_korpa', lang: 'en'},
    {id: 'social_network', model: 'graph', nameKey: 'dataset_drustvena_mreza', lang: 'en'},
    {id: 'movies_graph', model: 'graph', nameKey: 'dataset_filmovi_graf', lang: 'en'},
    {id: 'road_network', model: 'graph', nameKey: 'dataset_saobracaj', lang: 'en'},
];

/** The dataset of a block which names none, by the language of the sample data. */
export const DEFAULT_DATASETS = {en: 'school', sr: 'skola'};

/** Groups of presets, in the order they are listed. */
export const PRESET_GROUPS = ['bp2', 'bp3'];

/**
 * The language of the names and data of a dataset.
 *
 * @param {Object} dataset A dataset
 * @returns {string} "en" or "sr"
 */
export const datasetLang = (dataset) => dataset?.lang || 'sr';

/**
 * Key of the language string with the title of a preset.
 *
 * @param {string} id Preset id
 * @returns {string}
 */
export const presetTitleKey = (id) => `preset_${id.replace(/^en_/, '')}`;

/**
 * Key of the language string with the task of an ER preset.
 *
 * @param {string} id Preset id
 * @returns {string}
 */
export const presetTaskKey = (id) => `presettask_${id.replace(/^en_/, '')}`;

/**
 * Key of the language string with the title of a non-relational preset.
 *
 * @param {string} id Preset id
 * @returns {string}
 */
export const nosqlPresetTitleKey = (id) => `nosqlpreset_${id.replace(/^en_/, '')}`;

/**
 * Keys of the language strings of presets: the title of every one and the task of every ER preset.
 *
 * @param {Object[]} presets
 * @returns {string[]}
 */
export const stringKeysOf = (presets) => [...new Set(presets.flatMap((p) => (p.language === 'er' ?
    [presetTitleKey(p.id), presetTaskKey(p.id)] : [presetTitleKey(p.id)])))];

/**
 * The entry of a dataset, or the default one of the language when there is no such dataset.
 *
 * @param {string} id
 * @param {string} [lang] Language of the sample data of the site
 * @returns {{id: string, nameKey: string, lang: string}}
 */
export const findDataset = (id, lang = 'en') => DATASET_INDEX.find((d) => d.id === id)
    || DATASET_INDEX.find((d) => d.id === (DEFAULT_DATASETS[lang] || DEFAULT_DATASETS.en));

/**
 * Entries of a list with those of one language first.
 *
 * @param {Object[]} index
 * @param {string} lang
 * @returns {Object[]}
 */
export const langFirst = (index, lang) => [...index.filter((d) => d.lang === lang), ...index.filter((d) => d.lang !== lang)];

// The names of the modules are written out, as RequireJS has to find them; a relative name fails in the browser.
const LOADERS = {
    datasets: {
        en: async() => (await import('filter_dblab/datasets_en-lazy')).DATASETS_EN,
        sr: async() => (await import('filter_dblab/datasets_sr-lazy')).DATASETS_SR,
    },
    presets: {
        en: async() => (await import('filter_dblab/presets_en-lazy')).PRESETS_EN,
        sr: async() => (await import('filter_dblab/presets_sr-lazy')).PRESETS_SR,
    },
    nosqlDatasets: {
        en: async() => (await import('filter_dblab/nosql_datasets_en-lazy')).NOSQL_DATASETS_EN,
        sr: async() => (await import('filter_dblab/nosql_datasets_sr-lazy')).NOSQL_DATASETS_SR,
    },
    nosqlPresets: {
        en: async() => (await import('filter_dblab/nosql_presets_en-lazy')).NOSQL_PRESETS_EN,
        sr: async() => (await import('filter_dblab/nosql_presets_sr-lazy')).NOSQL_PRESETS_SR,
    },
};

/**
 * The presets of the SQLite lab and of the ER editor in one language.
 *
 * @param {string} lang "en" or "sr"
 * @returns {Promise<Object[]>}
 */
export const loadPresets = (lang) => LOADERS.presets[lang === 'sr' ? 'sr' : 'en']();

/**
 * The non-relational presets of one model in one language.
 *
 * @param {string} model "document", "kv" or "graph"
 * @param {string} lang "en" or "sr"
 * @returns {Promise<Object[]>}
 */
export const loadNosqlPresets = async(model, lang) => (await LOADERS.nosqlPresets[lang === 'sr' ? 'sr' : 'en']())
    .filter((p) => p.model === model);

/**
 * A dataset with its script.
 *
 * @param {{id: string, lang: string}} entry Entry of DATASET_INDEX or NOSQL_DATASET_INDEX
 * @returns {Promise<Object>}
 */
export const loadDataset = async(entry) => {
    const list = await LOADERS[entry.model ? 'nosqlDatasets' : 'datasets'][entry.lang]();
    return list.find((d) => d.id === entry.id);
};
