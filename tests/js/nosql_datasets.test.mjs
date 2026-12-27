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
 * Node unit tests for the datasets and presets of the non-relational models: every dataset loads without an error and
 * every preset runs on its dataset.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (f) => import(pathToFileURL(path.join(repoRoot, 'amd/src', f)).href);
const {NOSQL_DATASETS, NOSQL_MODELS} = await load('nosql_datasets-lazy.js');
const {NOSQL_PRESETS} = await load('nosql_presets-lazy.js');
const {createNosql} = await load('engine/nosql/nosql_database-lazy.js');

test('every dataset loads without an error', () => {
    for (const ds of Object.values(NOSQL_DATASETS)) {
        assert.ok(NOSQL_MODELS.includes(ds.model), ds.id);
        const db = createNosql(ds.model);
        const results = db.load(ds.script);
        assert.equal(results.filter((r) => r.kind === 'error').length, 0, `${ds.id}: ${JSON.stringify(results.find((r) => r.kind === 'error'))}`);
        assert.ok(db.summary().length > 0, ds.id);
    }
});

test('every preset runs on its dataset without an error (except the ones that show an error on purpose)', () => {
    const onPurpose = ['doc_index', 'en_doc_index'];
    for (const preset of NOSQL_PRESETS) {
        const ds = NOSQL_DATASETS[preset.dataset];
        assert.ok(ds, `${preset.id}: dataset ${preset.dataset}`);
        assert.equal(ds.model, preset.model, preset.id);
        const db = createNosql(ds.model);
        db.load(ds.script);
        const results = db.run(preset.text);
        assert.ok(results.length > 0, preset.id);
        const failed = results.find((r) => r.kind === 'error');
        if (onPurpose.includes(preset.id)) {
            assert.ok(failed, `${preset.id} should end with an error`);
        } else {
            assert.equal(failed, undefined, `${preset.id}: ${JSON.stringify(failed)}`);
        }
    }
});

test('the presets answer what their comments promise', () => {
    const run = (id) => {
        const preset = NOSQL_PRESETS.find((p) => p.id === id);
        const db = createNosql(preset.model);
        db.load(NOSQL_DATASETS[preset.dataset].script);
        return db.run(preset.text);
    };
    assert.deepEqual(run('doc_find')[0].docs, [{ime: 'Ana', prezime: 'Jovanovic'}, {ime: 'Jelena', prezime: 'Nikolic'},
        {ime: 'Sara', prezime: 'Ilic'}]);
    assert.deepEqual(run('doc_group')[0].docs.map((d) => d._id), ['isporuceno', 'u obradi', 'otkazano']);
    assert.equal(run('doc_unwind')[0].docs[0]._id, 'P01');
    assert.equal(run('doc_lookup')[0].docs[0].autor, 'Nenad Ilic');
    assert.deepEqual(run('graph_city')[0].rows[0], ['Beograd', 3, ['Ana', 'Jelena', 'Sara']]);
    assert.deepEqual(run('graph_fof')[0].rows, [['Jelena'], ['Luka']].filter(() => true));
    assert.equal(run('kv_expire')[3].text, '(integer) 0');
});
