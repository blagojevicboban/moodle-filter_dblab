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
 * Node unit tests for the completion of the NoSQL editors.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {nosqlComplete, completionSummary, REDIS_COMMANDS} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/ui/nosql_complete-lazy.js')).href);
const {createNosql} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/nosql/nosql_database-lazy.js')).href);

const labels = (r) => r.items.map((i) => i.label);
const at = (model, summary, text) => nosqlComplete(model, summary, text, text.length);

const docs = [{name: 'ucenici', count: 2, fields: ['ime', 'prezime', 'razred']}, {name: 'ocene', count: 1, fields: ['ocena']}];

test('document: collections after db.', () => {
    const r = at('document', docs, 'db.uc');
    assert.deepEqual(labels(r), ['ucenici']);
    assert.equal(r.start, 3);
    assert.equal(at('document', docs, 'db.').trigger, true);
    assert.ok(labels(at('document', docs, 'db.')).includes('getCollectionNames'));
});

test('document: methods after the collection and cursor methods after a call', () => {
    assert.deepEqual(labels(at('document', docs, 'db.ucenici.findO')), ['findOne', 'findOneAndUpdate', 'findOneAndDelete']);
    assert.deepEqual(labels(at('document', docs, 'db.ucenici.find({}).so')), ['sort']);
});

test('document: operators after a dollar sign', () => {
    const r = at('document', docs, 'db.ucenici.find({razred: {$g');
    assert.deepEqual(labels(r), ['$gt', '$gte', '$group']);
    assert.equal(r.start, 'db.ucenici.find({razred: {'.length);
});

test('document: fields of the collection named in the statement', () => {
    assert.deepEqual(labels(at('document', docs, 'db.ucenici.find({pre')), ['prezime']);
    assert.deepEqual(labels(at('document', docs, 'db.ocene.find({o')), ['ocena']);
    // Without a collection in the text, the fields of all collections.
    assert.deepEqual(labels(at('document', docs, '{oc')), ['ocena']);
});

test('document: no suggestion when the word is already complete', () => {
    assert.deepEqual(labels(at('document', docs, 'db.ucenici')), []);
});

test('kv: commands at the start of a line, keys later', () => {
    const keys = [{key: 'user:1', type: 'hash', size: 2}, {key: 'visits', type: 'string', size: 1}];
    assert.deepEqual(labels(at('kv', keys, 'hg')), ['HGET', 'HGETALL']);
    assert.deepEqual(labels(at('kv', keys, 'SET a 1\nzr')), ['ZREM', 'ZRANK', 'ZREVRANK', 'ZRANGE', 'ZREVRANGE', 'ZRANGEBYSCORE']);
    assert.deepEqual(labels(at('kv', keys, 'HGETALL us')), ['user:1']);
    assert.equal(at('kv', keys, 'HGETALL us').start, 'HGETALL '.length);
});

test('kv: every command of the engine is offered', () => {
    const source = fs.readFileSync(path.join(repoRoot, 'amd/src/engine/nosql/kv_engine-lazy.js'), 'utf8');
    const names = [...source.matchAll(/^ {4}([A-Z]+): \[/gm)].map((m) => m[1]);
    assert.ok(names.length > 60);
    assert.deepEqual([...REDIS_COMMANDS].sort(), [...names].sort());
});

test('graph: labels inside round brackets, types inside square brackets', () => {
    const db = createNosql('graph');
    db.load("CREATE (:Osoba {ime:'Ana'})-[:PRIJATELJ]->(:Osoba {ime:'Ivo'}), (:Grad {ime:'Nis'})");
    const summary = completionSummary('graph', db);
    assert.deepEqual(labels(at('graph', summary, 'MATCH (a:O')), ['Osoba']);
    assert.deepEqual(labels(at('graph', summary, 'MATCH (a)-[r:PRI')), ['PRIJATELJ']);
    assert.deepEqual(labels(at('graph', summary, 'MATCH (a)-[r:PRIJATELJ]->(b:G')), ['Grad']);
    assert.equal(at('graph', summary, 'MATCH (a:').trigger, true);
});

test('graph: keywords', () => {
    assert.deepEqual(labels(at('graph', [], 'MATCH (a) RET')), ['RETURN']);
    assert.ok(labels(at('graph', [], 'MATCH (a) RETURN co')).includes('count('));
});

test('summary of the document and key-value models comes from the engine', () => {
    const db = createNosql('document');
    db.load("db.t.insertOne({aa: 1, bb: 2})");
    assert.deepEqual(labels(at('document', completionSummary('document', db), 'db.t.find({b')), ['bb']);
});
