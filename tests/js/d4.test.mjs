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
 * Node unit tests for relational algebra, normalisation and their presets.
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
const {evaluate, fromSql, parseExpressions} = await load('engine/relalg-lazy.js');
const fd = await load('engine/normalize-lazy.js');

const SQL = await initSqlJs({locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file)});

const school = openDatabase(SQL, DATASETS.skola.sql);
const rows = (db, text) => evaluate(db, text)[0].result.values;
const sorted = (values) => values.map((r) => JSON.stringify(r)).sort();
const same = (db, expression, sql) => {
    const expected = db.exec(sql)[0]?.values || [];
    assert.deepEqual(sorted(rows(db, expression)), sorted(expected), expression);
};
const small = openDatabase(SQL, `
CREATE TABLE r (a INTEGER, b TEXT);
CREATE TABLE s (b TEXT);
CREATE TABLE t (a INTEGER, b TEXT);
INSERT INTO r VALUES (1, 'x'), (1, 'y'), (2, 'x'), (3, 'y'), (1, 'x');
INSERT INTO s VALUES ('x'), ('y');
INSERT INTO t VALUES (2, 'x'), (4, 'z');`);

test('selection and projection give sets', () => {
    assert.deepEqual(rows(small, 'π[a](r)'), [[1], [2], [3]]);
    assert.deepEqual(rows(small, 'select[a >= 2 and b = "x"](r)'), [[2, 'x']]);
    assert.deepEqual(rows(small, "σ_{¬(a ≠ 1) ∨ b LIKE 'z%'}(r)"), [[1, 'x'], [1, 'y']]);
    same(school, 'π[ime, prezime](σ[prosek > 4.5](ucenici))', 'SELECT DISTINCT ime, prezime FROM ucenici WHERE prosek > 4.5');
});

test('set operators, products, joins and division', () => {
    assert.deepEqual(sorted(rows(small, 'r ∪ t')), sorted([[1, 'x'], [1, 'y'], [2, 'x'], [3, 'y'], [4, 'z']]));
    assert.deepEqual(rows(small, 'r ∩ t'), [[2, 'x']]);
    assert.deepEqual(sorted(rows(small, 't minus r')), sorted([[4, 'z']]));
    assert.deepEqual(rows(small, 'r ÷ s'), [[1]]);
    assert.equal(rows(small, 'r × s').length, 8);
    assert.deepEqual(evaluate(small, 'r × s')[0].result.columns, ['a', 'r.b', 's.b']);
    assert.equal(rows(small, 'r ⋈ s').length, 4);
    assert.equal(rows(small, 'r ⋈[r.b = s.b] s').length, 4);
    assert.equal(rows(small, 'r join[x.a < r.a] rename[x](r)').length, 5);
    same(school, 'π[prezime, ocena](ocene ⋈ ρ[id -> ucenik_id](π[id, prezime](ucenici)))',
        'SELECT DISTINCT u.prezime, o.ocena FROM ocene o JOIN ucenici u ON u.id = o.ucenik_id');
});

test('∩ binds more tightly than ∪ and −, products more tightly still', () => {
    const [tree] = parseExpressions('r ∪ t ∩ r × s');
    assert.equal(tree.op, 'union');
    assert.equal(tree.children[1].op, 'intersect');
    assert.equal(tree.children[1].children[1].op, 'times');
});

test('the tree counts the rows of every node and scripts may hold several expressions', () => {
    const results = evaluate(small, '-- one\nσ[a = 1](r); π[b](r);');
    assert.equal(results.length, 2);
    assert.deepEqual([results[0].tree.label, results[0].tree.rows, results[0].tree.children[0].rows], ['σ[a = 1]', 2, 4]);
});

test('mistakes are reported with a code', () => {
    const code = (text) => {
        try {
            evaluate(small, text);
        } catch (err) {
            return err.code;
        }
        return 'ok';
    };
    assert.equal(code('π[a](missing)'), 'unknownrel');
    assert.equal(code('π[c](r)'), 'unknownattr');
    assert.equal(code('σ[b = 1](r × s)'), 'ambiguous');
    assert.equal(code('r × r'), 'duplicate');
    assert.equal(code('r ∪ s'), 'degree');
    assert.equal(code('s ÷ r'), 'division');
    assert.equal(code('ρ[x(a)](r)'), 'rename');
    assert.equal(code('σ[1) OR (1](r)'), 'condition');
    assert.equal(code('σ[a IN (SELECT a FROM t)](r)'), 'unknownattr');
    assert.equal(code('σ[abs(a) = 1](r)'), 'condition');
    assert.equal(code('σ[a = 1; DROP TABLE r](r)'), 'condition');
    assert.equal(code('π[a](r) r'), 'syntax');
    assert.equal(code('-- nothing'), 'empty');
});

test('simple queries are written as expressions with the same result', () => {
    const queries = [
        'SELECT * FROM ucenici',
        'SELECT DISTINCT ime, prezime FROM ucenici WHERE prosek >= 4.5 AND godiste <> 2008;',
        'SELECT u.prezime, o.naziv FROM ucenici AS u JOIN odeljenja o ON o.id = u.odeljenje_id WHERE o.razred = 3',
        'SELECT ime AS vrednost FROM ucenici WHERE ime IN (\'Ana\', \'Luka\')',
        'SELECT id FROM ucenici EXCEPT SELECT ucenik_id FROM ocene',
        'SELECT id FROM ucenici UNION SELECT id FROM predmeti INTERSECT SELECT id FROM odeljenja',
    ];
    for (const query of queries) {
        same(school, fromSql(query), query);
    }
    assert.equal(fromSql('SELECT ime FROM ucenici WHERE prosek > 4'), 'π[ime](σ[prosek > 4](ucenici))');
    for (const query of ['SELECT COUNT(*) FROM ucenici', 'SELECT ime FROM ucenici ORDER BY ime',
        'SELECT * FROM ucenici LEFT JOIN ocene ON 1 = 1', 'SELECT id FROM ucenici UNION ALL SELECT id FROM ocene',
        'SELECT * FROM ucenici WHERE id IN (SELECT 1)', 'DELETE FROM ucenici']) {
        assert.throws(() => fromSql(query), {code: 'unsupported'}, query);
    }
});

const problem = (text) => fd.parseProblem(text);
const analyse = (p) => fd.normalForm((1 << p.attributes.length) - 1, p.dependencies);
const sets = (p, masks) => masks.map((m) => fd.setText(p.attributes, m));
const arrows = (p, list) => list.map((d) => `${fd.setText(p.attributes, d.left)}>${fd.setText(p.attributes, d.right)}`);

test('closure, candidate keys and normal forms', () => {
    const p = problem('R(A, B, C, D)\nAB -> C\nC -> D; D -> A\nclosure: C');
    assert.equal(fd.setText(p.attributes, fd.closure(p.closures[0], p.dependencies)), 'A, C, D');
    assert.deepEqual(sets(p, analyse(p).keys), ['A, B', 'B, C', 'B, D']);
    assert.equal(analyse(p).form, '3NF');
    assert.equal(analyse(problem('R(A,B,C)\nA->B\nB->C')).form, '2NF');
    assert.equal(analyse(problem('R(A,B,C)\nA->BC')).form, 'BCNF');
    assert.equal(analyse(problem('R(A,B)')).form, 'BCNF');
});

test('partial and transitive dependencies are told apart, also implied ones', () => {
    const p = problem('R(A,B,C,D)\nA->B\nB->C');
    const result = analyse(p);
    assert.equal(result.form, '1NF');
    assert.deepEqual(sets(p, result.keys), ['A, D']);
    assert.deepEqual(arrows(p, result.partial), ['A>B', 'A>C']);
    assert.deepEqual(arrows(p, result.transitive), ['B>C']);
});

test('minimal cover drops extraneous attributes and redundant dependencies', () => {
    const p = problem('R(A,B,C)\nA->BC\nB->C\nA->B\nAB->C');
    assert.deepEqual(arrows(p, fd.minimalCover(p.dependencies)), ['A>B', 'B>C']);
});

test('the suggested decomposition is lossless, preserving and in 3NF', () => {
    for (const text of ['R(A,B,C,D)\nA->B\nB->C', 'R(A,B,C)\nAB->C\nC->B', 'R(A,B,C,D,E)\nA->B\nC->D']) {
        const p = problem(text);
        const parts = fd.decompose((1 << p.attributes.length) - 1, p.dependencies);
        const check = fd.checkDecomposition(p.attributes.length, parts, p.dependencies);
        assert.deepEqual([check.covers, check.lossless, check.lost.length, check.is3nf], [true, true, 0, true], text);
    }
});

test('a bad decomposition is found out', () => {
    const p = problem('R(A,B,C)\nA->B\nB->C\ndecomposition: R1(A,B); R2(A,C)');
    const check = fd.checkDecomposition(3, p.decomposition, p.dependencies);
    assert.deepEqual([check.covers, check.lossless, check.lost.length, check.is3nf], [true, true, 1, true]);
    const lossy = fd.checkDecomposition(3, fd.parseDecomposition(p.attributes, '(A, C) (B, C)'), p.dependencies);
    assert.equal(lossy.lossless, false);
    const whole = fd.checkDecomposition(3, fd.parseDecomposition(p.attributes, 'R(A,B,C)'), p.dependencies);
    assert.deepEqual([whole.lossless, whole.is3nf], [true, false]);
});

test('mistakes in a problem are reported with a code', () => {
    for (const [text, code] of [['', 'relation'], ['R A, B', 'relation'], ['R(A,A)', 'relation'], ['R(A,B)\nA B', 'dependency'],
        ['R(A,B)\nA -> Z', 'unknownattr'], ['R(A,B)\ndecomposition: A, B', 'decomposition'],
        [`R(${Array.from({length: 16}, (v, i) => `x${i}`)})`, 'toolarge']]) {
        assert.throws(() => problem(text), {code}, text);
    }
});

test('the algebra and normalisation presets run', () => {
    for (const id of ['ra_basics', 'ra_join']) {
        const preset = getPreset(id);
        for (const {result} of evaluate(openDatabase(SQL, DATASETS[preset.dataset].sql), preset.sql)) {
            assert.ok(result.values.length > 0, `${id} ${result.columns}`);
        }
    }
    const closurePreset = problem(getPreset('fd_closure').sql);
    assert.equal(analyse(closurePreset).form, '1NF');
    const normalise = problem(getPreset('normalize_to_3nf').sql);
    assert.equal(analyse(normalise).form, '2NF');
    const check = fd.checkDecomposition(normalise.attributes.length, normalise.decomposition, normalise.dependencies);
    assert.deepEqual([check.lossless, check.lost.length, check.is3nf], [true, 0, true]);
});
