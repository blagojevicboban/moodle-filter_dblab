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
 * Node unit tests for the engine "mysql": the request to the runner and the reading of its answer.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {buildRequest, interpretAnswer, parseResultSets, sendRequest, MAX_PROGRAM} =
    await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/server_run-lazy.js')).href);

test('the setup goes in front of the code of the student', () => {
    const request = buildRequest(7, 'CREATE TABLE t (id INT);\nINSERT INTO t VALUES (1);\n', ' SELECT * FROM t; ');
    assert.deepEqual(request, {contextid: 7, lang: 'mysql',
        code: 'CREATE TABLE t (id INT);\nINSERT INTO t VALUES (1);\nSELECT * FROM t;', stdin: ''});
    assert.equal(buildRequest(7, '', 'SELECT 1;').code, 'SELECT 1;');
    assert.equal(buildRequest(7, 'x'.repeat(MAX_PROGRAM), 'SELECT 1;'), null);
});

test('the answer of the run is awaited, not the array of promises of core/ajax', async() => {
    const calls = [];
    const ajax = {call: (requests) => {
        calls.push(...requests);
        return requests.map(() => Promise.resolve({status: 'ok', stdout: '49'}));
    }};
    const request = buildRequest(7, '', 'SELECT 49;');
    assert.deepEqual(interpretAnswer(await sendRequest(ajax, request)), {kind: 'output', text: '49', time: null});
    assert.deepEqual(calls, [{methodname: 'tiny_codelab_run', args: request}]);
    await assert.rejects(sendRequest({call: () => [Promise.reject(new Error('nopermissions'))]}, request), /nopermissions/);
});

test('answers of the web service', () => {
    assert.deepEqual(interpretAnswer({status: 'ok', stdout: 'a\n1\n', time: 0.5}), {kind: 'output', text: 'a\n1\n', time: 0.5});
    for (const status of ['nolanguage', 'notconfigured', 'ratelimit', 'toolarge', 'busy']) {
        assert.equal(interpretAnswer({status}).kind, status);
    }
    assert.equal(interpretAnswer({status: 'time', stderr: 'Query execution was interrupted'}).kind, 'time');
    const failed = interpretAnswer({status: 'runtime', stdout: 'a\n1\n', stderr: 'ERROR 1146 (42S02): Table doesn\'t exist'});
    assert.deepEqual([failed.kind, failed.text], ['error', 'ERROR 1146 (42S02): Table doesn\'t exist']);
    assert.equal(interpretAnswer(null).kind, 'error');
});

test('the output of the client is read as bordered tables', () => {
    const one = '+----+------+\n| id | name |\n+----+------+\n|  1 | Ana  |\n|  2 | NULL |\n+----+------+\n';
    assert.deepEqual(parseResultSets(one), [{columns: ['id', 'name'], values: [['1', 'Ana'], ['2', null]]}]);
    const two = '+---+\n| a |\n+---+\n| 1 |\n+---+\n+---+\n| b |\n+---+\n| 2 |\n+---+\n';
    assert.deepEqual(parseResultSets(two).map((set) => set.columns[0]), ['a', 'b']);
    // Not a table: text, or a table cut in the middle.
    assert.equal(parseResultSets('ERROR 1146 (42S02): Table does not exist'), null);
    assert.equal(parseResultSets('+---+\n| a |\n+---+\n| 1 |\n'), null);
    assert.equal(parseResultSets(''), null);
});
