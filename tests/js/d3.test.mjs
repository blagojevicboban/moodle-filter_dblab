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
 * Node unit tests for the conceptual ER model (er-v1): checks and the translation to tables.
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
const {checkModel, translate, identifier, normalizeName} =
    await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/er_model-lazy.js')).href);
const {openDatabase} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/sqlite_runner-lazy.js')).href);
const SQL = await initSqlJs({locateFile: (file) => path.join(repoRoot, 'thirdparty/sqljs', file)});

const attr = (name, extra = {}) => ({name, ...extra});
const school = () => ({
    schema: 'er-v1',
    entities: [
        {id: 'o', name: 'Odeljenje', attributes: [attr('id', {key: true, type: 'INTEGER'}), attr('naziv')]},
        {id: 'u', name: 'Učenik', attributes: [attr('jmbg', {key: true}), attr('ime'), attr('adresa', {components: [{name: 'ulica'}, {name: 'grad'}]}),
            attr('telefon', {multi: true}), attr('starost', {derived: true})]},
        {id: 'p', name: 'Predmet', attributes: [attr('sifra', {key: true})]},
    ],
    relationships: [
        {id: 'r1', name: 'pripada', ends: [{entity: 'u', card: 'N', total: true}, {entity: 'o', card: '1'}], attributes: []},
        {id: 'r2', name: 'ocena', ends: [{entity: 'u', card: 'N'}, {entity: 'p', card: 'N'}], attributes: [attr('vrednost', {type: 'INTEGER'})]},
    ],
});
const tableByName = (result, name) => result.tables.find((table) => table.name === name);

test('names become identifiers and are compared without case or diacritics', () => {
    assert.equal(identifier('Učenik Škole'), 'ucenik_skole');
    assert.equal(identifier('1st'), 'x1st');
    assert.equal(normalizeName('Đak_Ime'), normalizeName('djak ime'));
});

test('a model without a key, a missing owner or a bad end is refused', () => {
    assert.deepEqual(checkModel(school()), []);
    assert.equal(checkModel({}).at(0).code, 'schema');
    const nokey = school();
    nokey.entities[2].attributes = [attr('naziv')];
    assert.deepEqual(checkModel(nokey).map((p) => p.code), ['nokey']);
    const badend = school();
    badend.relationships[0].ends[1].entity = 'zz';
    assert.deepEqual(checkModel(badend).map((p) => p.code), ['relationship']);
    const weak = school();
    weak.entities.push({id: 'w', name: 'Cas', weak: true, identifiedBy: 'nema', attributes: [attr('broj', {key: true})]});
    assert.deepEqual(checkModel(weak).map((p) => p.code), ['noowner']);
});

test('entities, composite, multivalued and derived attributes, 1:N and M:N relationships', () => {
    const result = translate(school());
    const student = tableByName(result, 'ucenik');
    assert.deepEqual(student.columns.map((c) => c.name), ['jmbg', 'ime', 'adresa_ulica', 'adresa_grad', 'odeljenje_id']);
    assert.deepEqual(student.primaryKey, ['jmbg']);
    // 1:N: the foreign key is on the N side, mandatory because of the total participation.
    assert.deepEqual(student.foreignKeys, [{columns: ['odeljenje_id'], table: 'odeljenje', references: ['id']}]);
    assert.equal(student.columns.find((c) => c.name === 'odeljenje_id').notNull, true);
    assert.equal(student.columns.find((c) => c.name === 'odeljenje_id').type, 'INTEGER');
    assert.deepEqual(result.notes, ['derived:Učenik.starost']);
    const phones = tableByName(result, 'ucenik_telefon');
    assert.deepEqual(phones.primaryKey, ['ucenik_jmbg', 'telefon']);
    // M:N: a table with both keys and the attribute of the relationship.
    const grade = tableByName(result, 'ocena');
    assert.deepEqual(grade.primaryKey, ['ucenik_jmbg', 'predmet_sifra']);
    assert.deepEqual(grade.columns.map((c) => c.name), ['ucenik_jmbg', 'predmet_sifra', 'vrednost']);
});

test('the SQL runs in SQLite and keeps the references', () => {
    const result = translate(school());
    const db = openDatabase(SQL, result.sql);
    db.exec("INSERT INTO odeljenje (id, naziv) VALUES (1, 'III-1'); INSERT INTO ucenik (jmbg, ime, odeljenje_id) VALUES ('1', 'Ana', 1);");
    assert.throws(() => db.exec("INSERT INTO ucenik (jmbg, ime, odeljenje_id) VALUES ('2', 'Bob', 9);"), /FOREIGN KEY/);
    assert.throws(() => db.exec("INSERT INTO ucenik (jmbg, ime) VALUES ('3', 'Cana');"), /NOT NULL/);
});

test('1:1 puts the foreign key on the side with total participation, and it is unique', () => {
    const model = school();
    model.relationships = [{id: 'r', name: 'vodi', ends: [{entity: 'o', card: '1'}, {entity: 'u', card: '1', total: true}], attributes: []}];
    const result = translate(model);
    assert.deepEqual(tableByName(result, 'ucenik').foreignKeys[0].table, 'odeljenje');
    assert.deepEqual(tableByName(result, 'ucenik').uniques, [['odeljenje_id']]);
    assert.equal(tableByName(result, 'odeljenje').foreignKeys.length, 0);
});

test('a weak entity has the key of its owner and its partial key', () => {
    const model = school();
    model.entities.push({id: 'c', name: 'Cas', weak: true, identifiedBy: 'r3', attributes: [attr('broj', {key: true, type: 'INTEGER'}), attr('tema')]});
    model.relationships.push({id: 'r3', name: 'ima', identifying: true, ends: [{entity: 'o', card: '1'}, {entity: 'c', card: 'N', total: true}], attributes: []});
    const result = translate(model);
    const lesson = tableByName(result, 'cas');
    assert.deepEqual(lesson.primaryKey, ['odeljenje_id', 'broj']);
    assert.deepEqual(lesson.foreignKeys, [{columns: ['odeljenje_id'], table: 'odeljenje', references: ['id']}]);
    // No table for the identifying relationship.
    assert.equal(tableByName(result, 'ima'), undefined);
    openDatabase(SQL, result.sql);
});

test('a relationship of an entity with itself uses the role for the column', () => {
    const model = {schema: 'er-v1', entities: [{id: 'z', name: 'Zaposleni', attributes: [attr('id', {key: true, type: 'INTEGER'})]}],
        relationships: [{id: 'r', name: 'sef', ends: [{entity: 'z', card: 'N', role: 'podredjeni'}, {entity: 'z', card: '1', role: 'sef'}], attributes: []}]};
    const result = translate(model);
    assert.deepEqual(tableByName(result, 'zaposleni').columns.map((c) => c.name), ['id', 'sef_id']);
    openDatabase(SQL, result.sql);
});

test('three variants of a generalization', () => {
    const model = {schema: 'er-v1',
        entities: [
            {id: 'o', name: 'Osoba', attributes: [attr('id', {key: true, type: 'INTEGER'}), attr('ime')]},
            {id: 'n', name: 'Nastavnik', attributes: [attr('zvanje')]},
            {id: 's', name: 'Student', attributes: [attr('indeks')]},
        ],
        relationships: [],
        generalizations: [{parent: 'o', children: ['n', 's'], disjoint: true, total: true}]};
    const children = translate(model);
    assert.deepEqual(tableByName(children, 'nastavnik').columns.map((c) => c.name), ['id', 'zvanje']);
    assert.deepEqual(tableByName(children, 'nastavnik').primaryKey, ['id']);
    assert.deepEqual(tableByName(children, 'nastavnik').foreignKeys, [{columns: ['id'], table: 'osoba', references: ['id']}]);

    const single = translate(model, {generalization: 'single'});
    assert.deepEqual(single.tables.map((t) => t.name), ['osoba']);
    assert.deepEqual(single.tables[0].columns.map((c) => c.name), ['id', 'ime', 'osoba_type', 'zvanje', 'indeks']);
    assert.equal(single.tables[0].columns.find((c) => c.name === 'osoba_type').notNull, true);

    const concrete = translate(model, {generalization: 'concrete'});
    assert.deepEqual(tableByName(concrete, 'student').columns.map((c) => c.name), ['id', 'ime', 'indeks']);
    assert.deepEqual(tableByName(concrete, 'student').primaryKey, ['id']);
    for (const result of [children, single, concrete]) {
        openDatabase(SQL, result.sql);
    }
});

test('a relationship of three entities has a table with the three keys', () => {
    const model = school();
    model.relationships = [{id: 'r', name: 'predaje', ends: [{entity: 'u', card: 'N'}, {entity: 'p', card: 'N'}, {entity: 'o', card: 'N'}], attributes: []}];
    const table = tableByName(translate(model), 'predaje');
    assert.deepEqual(table.primaryKey, ['ucenik_jmbg', 'predmet_sifra', 'odeljenje_id']);
});

const {renderSvg, layout} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/er_svg-lazy.js')).href);

test('the drawing gives a place to every element and marks keys, weak entities and total participation', () => {
    const model = school();
    model.entities.push({id: 'c', name: 'Cas <1>', weak: true, identifiedBy: 'r3', attributes: [attr('broj', {key: true})]});
    model.relationships.push({id: 'r3', name: 'ima', identifying: true, ends: [{entity: 'o', card: '1'}, {entity: 'c', card: 'N', total: true}]});
    const {svg, width, height} = renderSvg(model, {standalone: true});
    assert.ok(model.entities.every((e) => Number.isFinite(e.x) && Number.isFinite(e.y)));
    assert.ok(model.relationships.every((r) => Number.isFinite(r.x) && Number.isFinite(r.y)));
    assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.ok(width >= 600 && height >= 360);
    // One data-id for each entity and relationship; the text is escaped; the key is underlined.
    for (const id of ['o', 'u', 'p', 'c', 'r1', 'r2', 'r3']) {
        assert.ok(svg.includes(`data-id="${id}"`), id);
    }
    assert.ok(svg.includes('Cas &lt;1&gt;'));
    assert.ok(svg.includes('text-decoration="underline"'));
    // The weak entity has a second rectangle; the identifying relationship a second diamond.
    assert.equal((svg.match(/<polygon points="[^"]*" class="er-shape"\/>/g) || []).length, 3 + 1);
    assert.ok(svg.includes('ISA') === false);
});

test('a generalization is drawn with ISA and d or o; places given are kept', () => {
    const model = {schema: 'er-v1', entities: [
        {id: 'a', name: 'A', x: 10, y: 20, attributes: [attr('id', {key: true})]},
        {id: 'b', name: 'B', attributes: []}, {id: 'c', name: 'C', attributes: []}],
    relationships: [], generalizations: [{parent: 'a', children: ['b', 'c'], disjoint: true, total: true}]};
    const {svg} = renderSvg(layout(model));
    assert.equal([model.entities[0].x, model.entities[0].y].join(), '10,20');
    assert.ok(svg.includes('ISA') && svg.includes('data-kind="generalization"'));
});

const {PRESETS} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/presets-lazy.js')).href);

test('the ER presets are models which can be translated, and no SQL workspace offers them', () => {
    const presets = PRESETS.filter((p) => p.language === 'er');
    assert.equal(presets.length, 14);
    for (const preset of presets) {
        assert.deepEqual(checkModel(preset.model), [], preset.id);
        for (const generalization of ['children', 'single', 'concrete']) {
            const result = translate(preset.model, {generalization});
            openDatabase(SQL, result.sql);
        }
        assert.equal(preset.task, undefined, 'the text of a task is in the language files');
    }
    assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
});

test('every preset has a title, and every ER preset a task, in the three language files', async() => {
    const {presetStringKeys} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/presets-lazy.js')).href);
    const fs = await import('node:fs');
    for (const lang of ['en', 'sr_lt', 'sr_cr']) {
        const php = fs.readFileSync(path.join(repoRoot, 'lang', lang, 'filter_dblab.php'), 'utf8');
        for (const key of presetStringKeys()) {
            const m = php.match(new RegExp(String.raw`\$string\['${key}'\] = '((?:[^'\\]|\\.)*)';`));
            assert.ok(m && m[1].length > 8, `${lang}: ${key}`);
        }
    }
    assert.equal(presetStringKeys().length, PRESETS.filter((p) => p.lang !== 'en').length + 7);
});
