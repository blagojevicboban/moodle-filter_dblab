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
 * Tests of samples-lazy: the light index is the same as the data, and each language loads alone.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {DATASET_INDEX, NOSQL_DATASET_INDEX, findDataset, langFirst, loadDataset, loadNosqlPresets, loadPresets, nosqlPresetTitleKey,
    stringKeysOf} from 'filter_dblab/samples-lazy';
import {DATASETS, listDatasets} from 'filter_dblab/datasets-lazy';
import {PRESETS, presetStringKeys, presetsOfLang} from 'filter_dblab/presets-lazy';
import {NOSQL_DATASETS, NOSQL_MODELS, listNosqlDatasets} from 'filter_dblab/nosql_datasets-lazy';
import {nosqlPresetsOf} from 'filter_dblab/nosql_presets-lazy';

const source = (name) => readFileSync(new URL(`../../amd/src/${name}`, import.meta.url), 'utf8');
const entry = (d) => ({id: d.id, ...(d.model ? {model: d.model} : {}), nameKey: d.nameKey, lang: d.lang || 'sr'});

test('the index lists the same datasets as the data, in the same order', () => {
    assert.deepEqual(DATASET_INDEX, Object.values(DATASETS).map(entry));
    assert.deepEqual(NOSQL_DATASET_INDEX, Object.values(NOSQL_DATASETS).map(entry));
    for (const lang of ['en', 'sr']) {
        assert.deepEqual(langFirst(DATASET_INDEX, lang), listDatasets(lang).map(entry));
        for (const model of NOSQL_MODELS) {
            assert.deepEqual(langFirst(NOSQL_DATASET_INDEX.filter((d) => d.model === model), lang),
                listNosqlDatasets(model, lang).map(entry));
        }
    }
});

test('every dataset and the presets of each language can be loaded', async() => {
    for (const item of DATASET_INDEX) {
        assert.equal((await loadDataset(item)).sql, DATASETS[item.id].sql);
    }
    for (const item of NOSQL_DATASET_INDEX) {
        assert.equal((await loadDataset(item)).script, NOSQL_DATASETS[item.id].script);
    }
    for (const lang of ['en', 'sr']) {
        const presets = await loadPresets(lang);
        assert.deepEqual(presets, presetsOfLang(lang));
        // A workspace has the titles of one language only, so both must have the same keys.
        assert.deepEqual(stringKeysOf(presets).sort(), presetStringKeys().sort());
        assert.ok(presets.every((p) => ['bp2', 'bp3'].includes(p.group)));
        for (const model of NOSQL_MODELS) {
            assert.deepEqual(await loadNosqlPresets(model, lang), nosqlPresetsOf(model, lang));
        }
    }
    assert.equal(nosqlPresetTitleKey('en_doc_find'), 'nosqlpreset_doc_find');
    assert.equal(PRESETS.length, (await loadPresets('en')).length + (await loadPresets('sr')).length);
});

test('an unknown dataset is the default one of the language', () => {
    assert.equal(findDataset('company').id, 'company');
    assert.equal(findDataset('nothing', 'sr').id, 'skola');
    assert.equal(findDataset(undefined, 'en').id, 'school');
    assert.equal(findDataset('nothing', 'de').id, 'school');
});

test('the workspaces do not download the data of both languages', () => {
    for (const name of readdirSync(new URL('../../amd/src/ui', import.meta.url))) {
        assert.doesNotMatch(source(`ui/${name}`), /from '[^']*(datasets|presets)(_en|_sr)?-lazy'/, name);
    }
    assert.doesNotMatch(source('samples-lazy.js'), /^import /m);
    // A relative dynamic import works in Node and fails in the browser.
    assert.doesNotMatch(source('samples-lazy.js'), /import\('\.\.?\//);
});
