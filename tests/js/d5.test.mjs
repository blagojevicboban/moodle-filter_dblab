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
 * Node unit tests for the ORM view (D5): C# classes and the LINQ/SQL query builder.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {pascal, csharpType, describeModel, generateClasses, buildQuery} =
    await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/orm-lazy.js')).href);

const schema = {
    tables: [
        {name: 'odeljenje', columns: [
            {name: 'id', type: 'INTEGER', notNull: false, pk: true, fk: null},
            {name: 'naziv', type: 'TEXT', notNull: true, pk: false, fk: null},
        ]},
        {name: 'ucenik', columns: [
            {name: 'id', type: 'INTEGER', notNull: false, pk: true, fk: null},
            {name: 'ime', type: 'VARCHAR(50)', notNull: true, pk: false, fk: null},
            {name: 'prosek', type: 'REAL', notNull: false, pk: false, fk: null},
            {name: 'odeljenje_id', type: 'INTEGER', notNull: false, pk: false, fk: {table: 'odeljenje', column: 'id'}},
        ]},
    ],
};

test('names and types', () => {
    assert.equal(pascal('ucenik_skole'), 'UcenikSkole');
    assert.equal(pascal('Đak'), 'Djak');
    assert.equal(pascal('1st'), 'X1st');
    assert.equal(csharpType('INTEGER', true), 'int?');
    assert.equal(csharpType('VARCHAR(5)', false), 'string');
    assert.equal(csharpType('DECIMAL(8,2)', false), 'decimal');
    assert.equal(csharpType('DATETIME', true), 'DateTime?');
});

test('foreign keys become reference and collection navigations', () => {
    const [odeljenje, ucenik] = describeModel(schema);
    assert.deepEqual(ucenik.references.map((r) => [r.name, r.target, r.foreignKey]), [['Odeljenje', 'Odeljenje', 'OdeljenjeId']]);
    assert.deepEqual(odeljenje.collections.map((c) => [c.name, c.target]), [['Ucenik', 'Ucenik']]);
    const code = generateClasses(schema);
    assert.match(code, /public class Ucenik\n\{/);
    assert.match(code, /\[Key\]\n    public int Id \{ get; set; \}/);
    assert.match(code, /\[Required\]\n    public string Ime/);
    assert.match(code, /public double\? Prosek/);
    assert.match(code, /\[ForeignKey\("OdeljenjeId"\)\]\n    public Odeljenje Odeljenje \{ get; set; \}/);
    assert.match(code, /public ICollection<Ucenik> Ucenik \{ get; set; \} = new List<Ucenik>\(\);/);
    assert.match(code, /\[Column\("odeljenje_id"\)\]/);
});

test('the builder shows LINQ next to SQL, with Include as a join', () => {
    const result = buildQuery(schema, {
        table: 'ucenik',
        where: [{column: 'prosek', op: '>=', value: '4.5'}, {column: 'ime', op: 'LIKE', value: 'A%'}],
        orderBy: [{column: 'ime'}, {column: 'prosek', desc: true}],
        include: ['Odeljenje'],
    });
    assert.equal(result.error, '');
    assert.equal(result.linq, 'db.Ucenik\n    .Include(x => x.Odeljenje)\n    .Where(x => x.Prosek >= 4.5 && x.Ime.StartsWith("A"))' +
        '\n    .OrderBy(x => x.Ime)\n    .ThenByDescending(x => x.Prosek)\n    .ToList();');
    assert.equal(result.sql, 'SELECT *\nFROM "ucenik"\nLEFT JOIN "odeljenje" ON "ucenik"."odeljenje_id" = "odeljenje"."id"' +
        '\nWHERE "ucenik"."prosek" >= 4.5 AND "ucenik"."ime" LIKE \'A%\'' +
        '\nORDER BY "ucenik"."ime", "ucenik"."prosek" DESC;');
});

test('the N+1 case lists the extra query run once per row', () => {
    const result = buildQuery(schema, {table: 'ucenik', lazy: ['Odeljenje']});
    assert.equal(result.queries.length, 1);
    assert.equal(result.nPlusOne.length, 1);
    assert.match(result.nPlusOne[0], /FROM "odeljenje" WHERE "id" = @odeljenje_id; -- once per row/);
    const inverse = buildQuery(schema, {table: 'odeljenje', include: ['Ucenik'], lazy: ['Ucenik']});
    assert.match(inverse.sql, /LEFT JOIN "ucenik" ON "ucenik"\."odeljenje_id" = "odeljenje"\."id"/);
    assert.match(inverse.nPlusOne[0], /WHERE "odeljenje_id" = @id/);
});

test('bad input is refused and quotes are escaped', () => {
    assert.equal(buildQuery(schema, {table: 'nema'}).error, 'table');
    assert.equal(buildQuery(schema, {table: 'ucenik', include: ['X']}).error, 'include');
    assert.equal(buildQuery(schema, {table: 'ucenik', where: [{column: 'prosek', op: '=', value: 'abc'}]}).error, 'value');
    assert.equal(buildQuery(schema, {table: 'ucenik', where: [{column: 'ime', op: ';', value: 'a'}]}).error, 'condition');
    assert.match(buildQuery(schema, {table: 'ucenik', where: [{column: 'ime', op: '=', value: "O'Brien"}]}).sql, /'O''Brien'/);
});
