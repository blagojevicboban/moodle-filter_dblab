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
 * Node unit tests for the database unit tests (D5): reading a script and running it on fresh copies of the data.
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
const {parseTests, runTests} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/db_tests-lazy.js')).href);
const {openDatabase} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/sqlite_runner-lazy.js')).href);
const SQL = await initSqlJs({locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file)});

const GOOD = 'CREATE TABLE stavka (id INTEGER PRIMARY KEY, kolicina INTEGER CHECK (kolicina > 0));'
    + ' INSERT INTO stavka VALUES (1, 5);';
const BROKEN = 'CREATE TABLE stavka (id INTEGER PRIMARY KEY, kolicina INTEGER); INSERT INTO stavka VALUES (1, 5);';
const SCRIPT = `-- test: negative quantity is refused
INSERT INTO stavka VALUES (2, -5);
-- expect error
-- check: SELECT COUNT(*) FROM stavka
-- rows: [[1]]

-- test: a valid row is added
INSERT INTO stavka VALUES (2, 7);
-- check: SELECT id, kolicina FROM stavka ORDER BY id
-- rows: [[1, 5], [2, 7]]
`;

test('a script is read into tests', () => {
    const {tests, error} = parseTests(SCRIPT);
    assert.equal(error, '');
    assert.deepEqual(tests.map((t) => [t.name, t.expectError, t.action, t.check]), [
        ['negative quantity is refused', true, 'INSERT INTO stavka VALUES (2, -5);', 'SELECT COUNT(*) FROM stavka'],
        ['a valid row is added', false, 'INSERT INTO stavka VALUES (2, 7);', 'SELECT id, kolicina FROM stavka ORDER BY id'],
    ]);
    assert.deepEqual(tests[0].rows, [[1]]);
    assert.equal(parseTests('SELECT 1').error, 'empty');
    assert.equal(parseTests('-- test: a\nSELECT 1;\n-- check: SELECT 1\n-- rows: nope').error, 'rows');
    assert.equal(parseTests('-- test: a\nSELECT 1;\n-- rows: [[1]]').error, 'check');
});

test('tests pass on the correct schema and one catches the missing CHECK', () => {
    const {tests} = parseTests(SCRIPT);
    const good = runTests(() => openDatabase(SQL, GOOD), tests);
    assert.deepEqual(good.map((r) => r.passed), [true, true]);
    const broken = runTests(() => openDatabase(SQL, BROKEN), tests);
    assert.deepEqual(broken.map((r) => [r.passed, r.reason]), [[false, 'noerror'], [true, '']]);
});

test('every test starts from a fresh copy, and failures say why', () => {
    const {tests} = parseTests('-- test: a\nDELETE FROM stavka;\n-- check: SELECT COUNT(*) FROM stavka\n-- rows: [[0]]\n'
        + '-- test: b\nSELECT 1;\n-- check: SELECT COUNT(*) FROM stavka\n-- rows: [[1]]\n'
        + '-- test: c\nINSERT INTO nema VALUES (1);\n-- test: d\nSELECT 1;\n-- check: SELECT * FROM nema\n-- rows: []\n'
        + '-- test: e\nSELECT 1;\n-- check: SELECT 2\n-- rows: [[3]]\n');
    const res = runTests(() => openDatabase(SQL, GOOD), tests);
    assert.deepEqual(res.map((r) => r.reason), ['', '', 'error', 'check', 'rows']);
    assert.equal(res[4].detail, '[[2]]');
});
