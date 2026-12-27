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
 * Node unit tests verifying bundled sql.js datasets, presets, introspection and SQLite DDL generation.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const require = createRequire(import.meta.url);
const initSqlJs = require(path.join(repoRoot, 'thirdparty/sqljs/sql-wasm.js'));

const {DATASETS, listDatasets} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/datasets-lazy.js')).href);
const {PRESETS} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/presets-lazy.js')).href);
const {generateSqliteCreateTable, introspectDatabase} = await import(
    pathToFileURL(path.join(repoRoot, 'amd/src/engine/sqlddl_sqlite-lazy.js')).href
);
const {buildQuerySteps} = await import(
    pathToFileURL(path.join(repoRoot, 'amd/src/engine/query_stepper-lazy.js')).href
);

const SQL = await initSqlJs({
    locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file),
});

const wrapDb = (seedSql) => {
    const db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    db.run(seedSql);
    return {
        exec: (sql, maxRows = 500) => db.exec(sql).map((r) => ({
            columns: r.columns,
            values: r.values.slice(0, maxRows),
            truncated: r.values.length > maxRows,
        })),
        close: () => db.close(),
    };
};

test('all 6 built-in datasets load with foreign keys enabled and pass introspection', () => {
    const all = listDatasets();
    assert.equal(all.length, 12);
    for (const ds of all) {
        const db = wrapDb(ds.sql);
        const schema = introspectDatabase(db);
        assert.ok(schema.tables.length >= 2, `${ds.id} should have >= 2 tables`);
        for (const tbl of schema.tables) {
            assert.ok(tbl.rowCount > 0, `${ds.id}.${tbl.name} should have sample rows`);
            assert.ok(tbl.columns.some((c) => c.pk), `${ds.id}.${tbl.name} should have a PK`);
        }
        db.close();
    }
});

test('all 42 presets of the SQL workspace are known and the SQL ones return non-empty results', () => {
    // The presets of the ER editor (language er) have their own test in d3.test.mjs.
    assert.equal(PRESETS.filter((p) => p.language !== 'er' && p.lang !== 'en').length, 42);
    // The algebra and normalisation presets are run in d4.test.mjs.
    for (const preset of PRESETS.filter((p) => !p.language)) {
        const ds = DATASETS[preset.dataset];
        assert.ok(ds, `Missing dataset ${preset.dataset} for ${preset.id}`);
        const db = wrapDb(ds.sql);
        const results = db.exec(preset.sql);
        assert.ok(results.length >= 1, `${preset.id} should return at least one result set`);
        const last = results[results.length - 1];
        assert.ok(last.values.length >= 1, `${preset.id} should return >= 1 row`);
        db.close();
    }
});

test('buildQuerySteps decomposes SELECT into FROM/JOIN, WHERE, GROUP BY, HAVING and final steps', () => {
    const db = wrapDb(DATASETS.skola.sql);
    const sql = `SELECT o.naziv, COUNT(u.id) AS cnt, AVG(u.prosek) AS avg_p
        FROM odeljenja o
        JOIN ucenici u ON u.odeljenje_id = o.id
        WHERE u.prosek >= 4.0
        GROUP BY o.id, o.naziv
        HAVING COUNT(u.id) >= 2
        ORDER BY avg_p DESC;`;
    const steps = buildQuerySteps(db, sql);
    assert.deepEqual(steps.map((s) => s.stage), ['from', 'where', 'group', 'having', 'final']);
    assert.equal(steps[0].rowCount, 8);
    assert.ok(steps[1].rowCount < steps[0].rowCount);
    assert.ok(steps[4].rowCount >= 1);
    db.close();
});

test('generateSqliteCreateTable produces executable SQLite DDL with AUTOINCREMENT', () => {
    const ddl = generateSqliteCreateTable({
        name: 'kursevi',
        columns: [
            {name: 'id', type: 'INT', pk: true, autoIncrement: true, notNull: true},
            {name: 'naziv', type: 'VARCHAR(100)', notNull: true, unique: true},
        ],
        primaryKey: ['id'],
        foreignKeys: [],
    });
    assert.match(ddl, /INTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT/i);
    assert.ok(!ddl.includes('AUTO_INCREMENT'), 'Must not contain MySQL AUTO_INCREMENT');
    const db = wrapDb(ddl);
    const schema = introspectDatabase(db);
    assert.equal(schema.tables.length, 1);
    assert.equal(schema.tables[0].name, 'kursevi');
    db.close();
});
