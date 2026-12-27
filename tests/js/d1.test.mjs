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
 * Node unit tests for query plans, two sessions, backup and restore, and their presets.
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
const {getPreset} = await load('presets-lazy.js');
const {openDatabase} = await load('engine/sqlite_runner-lazy.js');
const {explainScript, stripLeadingComments} = await load('engine/query_plan-lazy.js');
const {dumpSql, isSqliteFile} = await load('engine/backup-lazy.js');
const {introspectDatabase} = await load('engine/sqlddl_sqlite-lazy.js');

const SQL = await initSqlJs({locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file)});

const open = (dataset) => openDatabase(SQL, DATASETS[dataset].sql);
const value = (db, sql) => db.exec(sql)[0].values[0][0];
const runPreset = (id) => {
    const preset = getPreset(id);
    const db = open(preset.dataset);
    const results = db.exec(preset.sql);
    return {db, preset, last: results[results.length - 1]};
};

test('comments in front of a statement are ignored', () => {
    assert.equal(stripLeadingComments(' -- a\n/* b\n */\n  SELECT 1 -- c'), 'SELECT 1 -- c');
    assert.equal(stripLeadingComments('-- only a comment'), '');
});

test('the plan shows the effect of an index and leaves the database unchanged', () => {
    const preset = getPreset('prodavnica_indexes_plan');
    const db = open(preset.dataset);
    const {plans, error} = explainScript(db, preset.sql);
    assert.equal(error, null);
    assert.deepEqual(plans.map((p) => p.tree[0].kind), ['scan', 'search', 'scan']);
    assert.match(plans[1].tree[0].detail, /idx_kategorija_cena/);
    assert.deepEqual(introspectDatabase(db).indexes, []);
    assert.equal(db.inTransaction(), false);
    db.close();
});

test('the plan applies changes only until it is done, inside an open transaction too', () => {
    const db = open('prodavnica');
    const before = value(db, 'SELECT COUNT(*) FROM stavke');
    db.exec('BEGIN; DELETE FROM stavke WHERE id = 1;');
    const {error} = explainScript(db, 'COMMIT; DELETE FROM stavke; SELECT * FROM stavke ORDER BY kolicina;');
    assert.equal(error, null);
    assert.equal(db.inTransaction(), true);
    assert.equal(value(db, 'SELECT COUNT(*) FROM stavke'), before - 1);
    db.exec('ROLLBACK');
    assert.equal(value(db, 'SELECT COUNT(*) FROM stavke'), before);
    db.close();
});

test('the plan keeps what was explained before a failing statement', () => {
    const db = open('skola');
    const {plans, error} = explainScript(db, 'SELECT * FROM ucenici; SELECT * FROM nema_je;');
    assert.equal(plans.length, 1);
    assert.match(error.message, /no such table/);
    assert.equal(db.inTransaction(), false);
    db.close();
});

test('trigger and view presets do what they say', () => {
    let run = runPreset('prodavnica_trigger_audit');
    assert.ok(run.last.values.length > 0);
    assert.deepEqual(introspectDatabase(run.db).triggers, ['trg_cena']);
    run.db.close();

    run = runPreset('prodavnica_trigger_integrity');
    assert.equal(run.last.values[0][2], 6);
    assert.throws(() => run.db.exec('INSERT INTO stavke (porudzbina_id, proizvod_id, kolicina, cena_po_komadu) '
        + 'VALUES (4, 1, 100, 1)'), /Nema dovoljno/);
    run.db.close();

    run = runPreset('skola_view_instead_of');
    assert.equal(value(run.db, 'SELECT prosek FROM ucenici WHERE id = 1'), 5);
    run.db.close();
});

test('the transaction preset ends with the transfer made and nothing open', () => {
    const {db, last} = runPreset('skola_transactions_bank');
    assert.deepEqual(last.values.map((r) => r[2]), [700, 800]);
    assert.equal(db.inTransaction(), false);
    db.close();
});

test('a second session sees only committed changes and cannot write past a lock', () => {
    const first = open('skola');
    const second = first.openSession();
    const count = value(first, 'SELECT COUNT(*) FROM ocene');
    first.exec('BEGIN; DELETE FROM ocene;');
    assert.equal(first.inTransaction(), true);
    assert.equal(second.inTransaction(), false);
    assert.equal(value(second, 'SELECT COUNT(*) FROM ocene'), count);
    assert.throws(() => second.exec('DELETE FROM predmeti WHERE id < 0'), /locked/);
    first.exec('COMMIT');
    assert.equal(value(second, 'SELECT COUNT(*) FROM ocene'), 0);
    assert.throws(() => second.exec('INSERT INTO ocene (ucenik_id, predmet_id, ocena, datum) VALUES (999, 1, 5, \'x\')'),
        /FOREIGN KEY/);
    second.close();
    first.close();
});

test('an SQL dump and a database file restore the same database', () => {
    const db = open('prodavnica');
    db.exec(`CREATE TABLE posebno (id INTEGER PRIMARY KEY, "a b" TEXT, r REAL, blob BLOB, dvostruko AS (r * 2));
        INSERT INTO posebno (id, "a b", r, blob) VALUES (1, 'O''Brien;
END;', 1.0, x'00ff'), (2, NULL, 0.1, NULL);
        CREATE INDEX idx_r ON posebno (r);
        CREATE VIEW v AS SELECT * FROM posebno;
        CREATE TRIGGER t AFTER INSERT ON posebno BEGIN UPDATE posebno SET r = 99 WHERE id = NEW.id; SELECT 1; END;
        DELETE FROM stavke WHERE id = 1;`);
    const snapshot = (d) => JSON.stringify([
        introspectDatabase(d),
        d.exec('SELECT *, typeof(r), typeof(blob) FROM posebno ORDER BY id'),
        d.exec('SELECT * FROM stavke ORDER BY id'),
        d.exec('SELECT * FROM sqlite_sequence ORDER BY name'),
    ]);
    const dump = dumpSql(db);
    const bytes = db.exportBytes();
    assert.equal(isSqliteFile(bytes), true);
    assert.equal(isSqliteFile(new TextEncoder().encode(dump)), false);
    for (const seed of [dump, bytes]) {
        const copy = openDatabase(SQL, seed);
        assert.equal(snapshot(copy), snapshot(db));
        assert.equal(value(copy, 'PRAGMA foreign_keys'), 1);
        copy.close();
    }
    db.close();
});

test('a damaged database file is refused', () => {
    const bytes = new Uint8Array(2048);
    bytes.set(new TextEncoder().encode('SQLite format 3\u0000'));
    assert.throws(() => openDatabase(SQL, bytes));
});

test('the backup preset restores the deleted rows', () => {
    const preset = getPreset('biblioteka_backup_restore');
    assert.equal(preset.manual, true);
    const db = open(preset.dataset);
    const dump = dumpSql(db);
    const before = value(db, 'SELECT COUNT(*) FROM pozajmice');
    db.exec(preset.sql);
    assert.equal(value(db, 'SELECT COUNT(*) FROM pozajmice'), 0);
    assert.equal(value(openDatabase(SQL, dump), 'SELECT COUNT(*) FROM pozajmice'), before);
    db.close();
});
