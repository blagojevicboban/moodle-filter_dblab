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
 * Node tests for the protection against endless queries: the guard with the real worker script, in a worker thread.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (file) => import(pathToFileURL(path.join(repoRoot, 'amd/src', file)).href);
const {createGuard} = await load('engine/sql_guard-lazy.js');
const {openDatabase} = await load('engine/sqlite_runner-lazy.js');
const {splitQuery} = await load('engine/query_stepper-lazy.js');
const {listQueries} = await load('engine/relalg-lazy.js');
const {rowsLabel} = await load('ui/result_grid-lazy.js');
const sqljsBase = path.join(repoRoot, 'thirdparty/sqljs').replace(/\\/g, '/');
const SQL = await createRequire(import.meta.url)(`${sqljsBase}/sql-wasm.js`)();

const SEED = 'CREATE TABLE t (a INTEGER); INSERT INTO t VALUES (1), (2);';
const ENDLESS = 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c) SELECT COUNT(*) FROM c;';
// A query which ends only when the mirror holds the given number of rows.
const endsWhen = (count, table = 't') => 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c '
    + `WHERE (SELECT COUNT(*) FROM ${table}) <> ${count}) SELECT COUNT(*) FROM c;`;

const SHIM = `
const {parentPort, workerData} = require('node:worker_threads');
globalThis.self = globalThis;
self.importScripts = (file) => { globalThis.initSqlJs = require(file); };
self.postMessage = (message) => parentPort.postMessage(message);
parentPort.on('message', (data) => self.onmessage({data}));
require(workerData);`;

const makeGuard = (t, options = {}) => {
    let started = 0;
    const guard = createGuard({sqljsBase, seed: SEED, limit: 700, startWorker: () => {
        started++;
        const thread = new Worker(SHIM, {eval: true, workerData: path.join(repoRoot, 'js/sqlite_worker.js')});
        const worker = {postMessage: (m) => thread.postMessage(m), terminate: () => thread.terminate()};
        thread.on('message', (data) => worker.onmessage({data}));
        thread.on('error', (error) => worker.onerror(error));
        return worker;
    }, ...options});
    t.after(() => guard.reset(''));
    return {guard, started: () => started};
};
const exec = (sql, session = 0) => ({type: 'exec', session, sql, maxRows: 500});

test('an endless query is stopped in every way to run it', async(t) => {
    const {guard} = makeGuard(t);
    assert.equal(await guard.check([exec('SELECT * FROM t')]), 'ok');
    assert.equal(await guard.check([exec(ENDLESS)]), 'timeout');
    assert.equal(await guard.check([{type: 'plan', session: 0, sql: `CREATE TABLE z AS ${ENDLESS}`}]), 'timeout');
    assert.equal(await guard.check([{type: 'tests', session: 0, tests: [{action: 'SELECT 1', check: ENDLESS}]}]), 'timeout');
    const steps = splitQuery('SELECT COUNT(*) FROM (WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c)'
        + ' SELECT x FROM c) WHERE x < 0');
    assert.equal(await guard.check(steps.map((step) => exec(step.sql))), 'timeout');
});

test('plan of an endless SELECT is allowed, since it is not run', async(t) => {
    const {guard} = makeGuard(t);
    const view = `CREATE VIEW v AS ${ENDLESS} SELECT COUNT(*) FROM v;`;
    assert.equal(await guard.check([{type: 'plan', session: 0, sql: view}]), 'ok');
    assert.equal(await guard.check([exec(view)]), 'timeout');
});

test('the mirror follows the database, also after a stopped query', async(t) => {
    const {guard, started} = makeGuard(t);
    assert.equal(await guard.check([exec('INSERT INTO t VALUES (3); SELECT * FROM nema')]), 'ok');
    assert.equal(await guard.check([exec(endsWhen(3))]), 'ok');
    assert.equal(await guard.check([exec(`INSERT INTO t VALUES (4); ${ENDLESS}`)]), 'timeout');
    // The stopped script has not run in the page, so its INSERT is not in the mirror either.
    assert.equal(await guard.check([exec(endsWhen(3))]), 'ok');
    assert.equal(started(), 2);
    guard.reset('CREATE TABLE t (a INTEGER);');
    assert.equal(await guard.check([exec(endsWhen(0))]), 'ok');
});

test('transactions, temporary tables and the second session survive a new worker', async(t) => {
    const {guard} = makeGuard(t);
    await guard.check([exec('CREATE TEMP TABLE pom (a); INSERT INTO pom VALUES (1); CREATE TABLE s (a)')]);
    guard.note('openSession');
    await guard.check([exec('BEGIN; INSERT INTO s VALUES (1), (2)')]);
    assert.equal(await guard.check([exec(ENDLESS)]), 'timeout');
    assert.equal(await guard.check([exec(endsWhen(2, 's')), exec(endsWhen(1, 'pom'))]), 'ok');
    assert.equal(await guard.check([exec(endsWhen(0, 's'), 1)]), 'ok');
    assert.equal(await guard.check([exec('ROLLBACK')]), 'ok');
    guard.note('closeSession');
    assert.equal(await guard.check([exec(endsWhen(0, 's'))]), 'ok');
});

test('a run can be cancelled, and a missing worker does not stop anybody', async(t) => {
    const {guard} = makeGuard(t);
    const running = guard.check([exec(ENDLESS)]);
    guard.reset(SEED);
    assert.equal(await running, 'cancelled');
    assert.equal(await guard.check([exec('SELECT 1')]), 'ok');
    const {guard: without} = makeGuard(t, {startWorker: () => {
        throw new Error('no workers');
    }});
    assert.equal(await without.check([exec(ENDLESS)]), 'ok');
    const {guard: broken} = makeGuard(t, {sqljsBase: '/nowhere'});
    assert.equal(await broken.check([exec(ENDLESS)]), 'ok');
});

test('endless rows are cut, and a query without rows keeps its columns', () => {
    const db = openDatabase(SQL, SEED);
    const [rows] = db.exec('WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c) SELECT x FROM c', 500);
    assert.equal(rows.values.length, 500);
    assert.equal(rows.truncated, true);
    assert.equal(db.exec('SELECT * FROM t', 2)[0].truncated, false);
    assert.deepEqual(db.exec('SELECT a FROM t WHERE a > 9'), [{columns: ['a'], values: [], truncated: false}]);
    assert.deepEqual(db.exec('INSERT INTO t VALUES (3); PRAGMA foreign_keys = ON'), []);
    assert.throws(() => db.exec('SELECT 1; SELECT * FROM nema'), /no such table/);
    db.exec('DROP TABLE t');
    assert.deepEqual(listQueries(openDatabase(SQL, SEED), 't').length, 2);
    db.close();
});

test('rows are counted in the plural of the page', () => {
    const page = globalThis.document;
    const label = (lang, count, strings) => {
        globalThis.document = {documentElement: {lang}};
        return rowsLabel(count, strings);
    };
    const en = {rows: 'rows', rows_few: 'rows', rows_one: 'row'};
    const sr = {rows: 'redova', rows_few: 'reda', rows_one: 'red'};
    assert.deepEqual([0, 1, 2].map((n) => label('en', n, en)), ['0 rows', '1 row', '2 rows']);
    assert.deepEqual([1, 4, 5, 11, 21, 22].map((n) => label('sr-lt', n, sr)),
        ['1 red', '4 reda', '5 redova', '11 redova', '21 red', '22 reda']);
    globalThis.document = page;
});
