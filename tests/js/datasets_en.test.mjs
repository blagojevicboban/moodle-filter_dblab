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
 * Every English preset behaves as the Serbian one it is generated from.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const initSqlJs = require(path.join(repoRoot, 'thirdparty/sqljs/sql-wasm.js'));
const load = (file) => import(pathToFileURL(path.join(repoRoot, 'amd/src', file)).href);

const {DATASETS} = await load('datasets-lazy.js');
const {PRESETS, getPreset} = await load('presets-lazy.js');
const {NOSQL_DATASETS} = await load('nosql_datasets-lazy.js');
const {NOSQL_PRESETS, getNosqlPreset} = await load('nosql_presets-lazy.js');
const {openDatabase} = await load('engine/sqlite_runner-lazy.js');
const {evaluate} = await load('engine/relalg-lazy.js');
const {parseProblem} = await load('engine/normalize-lazy.js');
const {createNosql} = await load('engine/nosql/nosql_database-lazy.js');

const SQL = await initSqlJs({locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file)});

/** The shape of a result, without the words which differ between the two languages. */
const shape = (value) => {
    if (Array.isArray(value)) {
        return value.map(shape);
    }
    if (value && typeof value === 'object') {
        return Object.values(value).map(shape);
    }
    return typeof value === 'string' ? 'text' : value;
};

const attempt = (run) => {
    try {
        return {ok: run()};
    } catch (e) {
        return {error: true};
    }
};

const runSql = (preset) => {
    const db = openDatabase(SQL, DATASETS[preset.dataset].sql);
    if (preset.language === 'ra') {
        return attempt(() => shape(evaluate(db, preset.sql)));
    }
    return attempt(() => db.exec(preset.sql).map((r) => ({columns: r.columns.length,
        rows: r.values.map((row) => JSON.stringify(shape(row))).sort()})));
};

test('every Serbian SQL preset has an English one with the same results', () => {
    const serbian = PRESETS.filter((p) => p.lang !== 'en');
    assert.equal(PRESETS.length, 2 * serbian.length);
    for (const preset of serbian) {
        const english = getPreset(`en_${preset.id}`);
        assert.equal(DATASETS[english.dataset].lang, 'en', preset.id);
        if (preset.language === 'er') {
            assert.equal(english.model.entities.length, preset.model.entities.length, preset.id);
        } else if (preset.language === 'fd') {
            const problems = (text) => shape(parseProblem(text));
            assert.deepEqual(problems(english.sql), problems(preset.sql), preset.id);
        } else {
            const expected = runSql(preset);
            assert.ok(expected.ok, preset.id);
            assert.deepEqual(runSql(english), expected, preset.id);
        }
    }
});

test('every NoSQL preset has an English one with the same results', () => {
    const serbian = NOSQL_PRESETS.filter((p) => p.lang !== 'en');
    assert.equal(NOSQL_PRESETS.length, 2 * serbian.length);
    const run = (preset) => {
        const db = createNosql(preset.model);
        db.load(NOSQL_DATASETS[preset.dataset].script);
        return db.run(preset.text).map((r) => ({error: Boolean(r.error), rows: (r.rows ?? []).length}));
    };
    for (const preset of serbian) {
        assert.deepEqual(run(getNosqlPreset(`en_${preset.id}`)), run(preset), preset.id);
    }
});
