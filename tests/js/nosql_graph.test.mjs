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
 * Node unit tests for the graph model (a subset of Cypher).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {GraphDatabase, formatCell} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/nosql/graph_engine-lazy.js')).href);

const SEED = `
CREATE (ana:Osoba {ime: 'Ana', godine: 30}), (marko:Osoba {ime: 'Marko', godine: 25}),
       (jelena:Osoba {ime: 'Jelena', godine: 41}), (petar:Osoba {ime: 'Petar', godine: 19}),
       (bg:Grad {ime: 'Beograd'}), (ns:Grad {ime: 'Novi Sad'}),
       (ana)-[:PRIJATELJ {od: 2015}]->(marko), (marko)-[:PRIJATELJ {od: 2018}]->(jelena),
       (jelena)-[:PRIJATELJ {od: 2020}]->(petar),
       (ana)-[:ZIVI_U]->(bg), (marko)-[:ZIVI_U]->(ns), (jelena)-[:ZIVI_U]->(bg), (petar)-[:ZIVI_U]->(bg)`;

const fresh = () => {
    const db = new GraphDatabase();
    const out = db.run(SEED);
    assert.equal(out[0].kind, 'summary', JSON.stringify(out));
    return db;
};
const table = (db, text) => {
    const [r] = db.run(text);
    assert.equal(r.kind, 'table', JSON.stringify(r));
    return r;
};
const col = (db, text) => table(db, text).rows.map((row) => row[0]);

test('CREATE counts what it made and builds the graph', () => {
    const db = new GraphDatabase();
    const [r] = db.run(SEED);
    assert.deepEqual(r.stats, {nodesCreated: 6, relsCreated: 7, nodesDeleted: 0, relsDeleted: 0, propsSet: 0, labelsAdded: 0});
    assert.deepEqual(db.describe(), {labels: [{name: 'Grad', count: 2}, {name: 'Osoba', count: 4}],
        types: [{name: 'PRIJATELJ', count: 3}, {name: 'ZIVI_U', count: 4}]});
});

test('MATCH with labels, properties, WHERE, ORDER BY and LIMIT', () => {
    const db = fresh();
    assert.deepEqual(col(db, 'MATCH (p:Osoba) RETURN p.ime ORDER BY p.ime'), ['Ana', 'Jelena', 'Marko', 'Petar']);
    assert.deepEqual(col(db, "MATCH (p:Osoba {ime: 'Ana'}) RETURN p.godine"), [30]);
    assert.deepEqual(col(db, 'MATCH (p:Osoba) WHERE p.godine > 24 AND p.godine < 41 RETURN p.ime ORDER BY p.godine DESC'),
        ['Ana', 'Marko']);
    assert.deepEqual(col(db, 'MATCH (p:Osoba) RETURN p.ime ORDER BY p.godine DESC SKIP 1 LIMIT 2'), ['Ana', 'Marko']);
    assert.deepEqual(col(db, "MATCH (p:Osoba) WHERE p.ime STARTS WITH 'M' OR p.ime CONTAINS 'ele' RETURN p.ime ORDER BY p.ime"),
        ['Jelena', 'Marko']);
    assert.deepEqual(col(db, "MATCH (p:Osoba) WHERE p.ime IN ['Ana', 'Petar'] RETURN p.ime ORDER BY p.ime"), ['Ana', 'Petar']);
    assert.deepEqual(table(db, 'MATCH (p:Osoba) RETURN p.ime AS ime, p.godine * 2 AS dvostruko ORDER BY dvostruko LIMIT 1'),
        {src: table(db, 'MATCH (p:Osoba) RETURN p.ime AS ime, p.godine * 2 AS dvostruko ORDER BY dvostruko LIMIT 1').src,
            kind: 'table', columns: ['ime', 'dvostruko'], rows: [['Petar', 38]],
            stats: {nodesCreated: 0, relsCreated: 0, nodesDeleted: 0, relsDeleted: 0, propsSet: 0, labelsAdded: 0}});
});

test('relationships: direction, type, properties and several hops', () => {
    const db = fresh();
    assert.deepEqual(table(db, 'MATCH (a:Osoba)-[r:PRIJATELJ]->(b:Osoba) RETURN a.ime, b.ime, r.od ORDER BY r.od').rows,
        [['Ana', 'Marko', 2015], ['Marko', 'Jelena', 2018], ['Jelena', 'Petar', 2020]]);
    assert.deepEqual(col(db, "MATCH (a:Osoba {ime: 'Marko'})-[:PRIJATELJ]-(b) RETURN b.ime ORDER BY b.ime"), ['Ana', 'Jelena']);
    assert.deepEqual(col(db, "MATCH (a:Osoba {ime: 'Marko'})<-[:PRIJATELJ]-(b) RETURN b.ime"), ['Ana']);
    assert.deepEqual(col(db, "MATCH (a:Osoba {ime: 'Ana'})-[:PRIJATELJ]->()-[:PRIJATELJ]->(c) RETURN c.ime"), ['Jelena']);
    assert.deepEqual(col(db, "MATCH (a:Osoba {ime: 'Ana'})-[:PRIJATELJ*1..3]->(c) RETURN c.ime ORDER BY c.ime"),
        ['Jelena', 'Marko', 'Petar']);
    assert.deepEqual(col(db, "MATCH (a:Osoba {ime: 'Ana'})-[:PRIJATELJ*3]->(c) RETURN c.ime"), ['Petar']);
    assert.deepEqual(col(db, "MATCH (a:Osoba)-[:ZIVI_U]->(g:Grad {ime: 'Novi Sad'}) RETURN a.ime"), ['Marko']);
    assert.deepEqual(col(db, "MATCH (a:Osoba)-[:PRIJATELJ|ZIVI_U]->(x) WHERE a.ime = 'Ana' RETURN labels(x)[0] ORDER BY labels(x)[0]"),
        ['Grad', 'Osoba']);
    assert.deepEqual(col(db, 'MATCH (a:Osoba)-[r]->(b) RETURN DISTINCT type(r) ORDER BY type(r)'), ['PRIJATELJ', 'ZIVI_U']);
});

test('aggregation, WITH and OPTIONAL MATCH', () => {
    const db = fresh();
    assert.deepEqual(table(db, 'MATCH (a:Osoba)-[:ZIVI_U]->(g:Grad) RETURN g.ime AS grad, count(*) AS n, collect(a.ime) AS ljudi ORDER BY n DESC').rows,
        [['Beograd', 3, ['Ana', 'Jelena', 'Petar']], ['Novi Sad', 1, ['Marko']]]);
    assert.deepEqual(table(db, 'MATCH (p:Osoba) RETURN count(p) AS n, avg(p.godine) AS avg, min(p.godine) AS min, max(p.godine) AS max, sum(p.godine) AS sum').rows,
        [[4, 28.75, 19, 41, 115]]);
    assert.deepEqual(table(db, 'MATCH (a:Osoba)-[:ZIVI_U]->(g:Grad) WITH g, count(a) AS n WHERE n > 1 RETURN g.ime, n').rows,
        [['Beograd', 3]]);
    assert.deepEqual(table(db, "MATCH (g:Grad) OPTIONAL MATCH (g)<-[:ZIVI_U]-(p:Osoba) WHERE p.godine > 40 RETURN g.ime, p.ime ORDER BY g.ime").rows,
        [['Beograd', 'Jelena'], ['Novi Sad', null]]);
    assert.deepEqual(table(db, 'MATCH (p:Osoba) RETURN count(*) AS n').rows, [[4]]);
    assert.deepEqual(table(db, 'MATCH (x:Nema) RETURN count(*) AS n').rows, [[0]]);
});

test('SET, REMOVE, MERGE and DELETE', () => {
    const db = fresh();
    assert.equal(db.run("MATCH (p:Osoba {ime: 'Ana'}) SET p.godine = p.godine + 1, p.vip = true, p:Admin")[0].stats.propsSet, 2);
    assert.deepEqual(table(db, "MATCH (p:Admin) RETURN p.godine, p.vip").rows, [[31, true]]);
    db.run("MATCH (p:Osoba {ime: 'Ana'}) REMOVE p.vip");
    assert.deepEqual(col(db, "MATCH (p:Admin) RETURN p.vip"), [null]);
    db.run("MERGE (g:Grad {ime: 'Beograd'})");
    db.run("MERGE (g:Grad {ime: 'Niš'})");
    assert.deepEqual(col(db, 'MATCH (g:Grad) RETURN g.ime ORDER BY g.ime'), ['Beograd', 'Niš', 'Novi Sad']);
    db.run("MATCH (a:Osoba {ime: 'Petar'}), (g:Grad {ime: 'Niš'}) CREATE (a)-[:ZIVI_U]->(g)");
    assert.equal(col(db, "MATCH (:Osoba {ime: 'Petar'})-[:ZIVI_U]->(g) RETURN g.ime").length, 2);
    const refuse = db.run("MATCH (p:Osoba {ime: 'Petar'}) DELETE p")[0];
    assert.equal(refuse.kind, 'error');
    assert.match(refuse.message, /DETACH DELETE/);
    const gone = db.run("MATCH (p:Osoba {ime: 'Petar'}) DETACH DELETE p")[0];
    assert.equal(gone.stats.nodesDeleted, 1);
    assert.equal(gone.stats.relsDeleted, 3);
    assert.equal(db.snapshot().nodes.length, 6);
});

test('errors, comments, several statements and the text of the cells', () => {
    const db = fresh();
    assert.match(db.run('MATCH (p:Osoba) RETURN q.ime')[0].message, /Variable `q` not defined/);
    assert.match(db.run('MATCH (p:Osoba RETURN p')[0].message, /SyntaxError/);
    assert.match(db.run('MATCH (p:Osoba)')[0].message, /must end with RETURN/);
    assert.match(db.run('RETURN foo(1)')[0].message, /Unknown function/);
    const two = db.run("MATCH (p:Osoba {ime: 'Ana'}) RETURN p.ime; MATCH (g:Grad) RETURN count(*) // two\n");
    assert.deepEqual(two.map((r) => r.rows[0][0]), ['Ana', 2]);
    assert.equal(formatCell(db.snapshot().nodes[0]), '(:Osoba {ime: "Ana", godine: 30})');
    assert.equal(formatCell(db.snapshot().rels[0]), '[:PRIJATELJ {od: 2015}]');
    assert.deepEqual(col(db, "UNWIND [1, 2, 3] AS x RETURN x * 2"), [2, 4, 6]);
    assert.deepEqual(col(db, "MATCH (p:Osoba) RETURN CASE WHEN p.godine >= 30 THEN 'stariji' ELSE 'mlađi' END ORDER BY p.ime LIMIT 1"), ['stariji']);
});

test('shortestPath, allShortestPaths and path functions', () => {
    const db = fresh();
    // Base path is Ana -> Marko -> Jelena -> Petar (3 hops); add two 2-hop shortcuts.
    db.run("MATCH (a:Osoba {ime: 'Ana'}), (j:Osoba {ime: 'Jelena'}) CREATE (a)-[:PRIJATELJ]->(j)");
    db.run("MATCH (m:Osoba {ime: 'Marko'}), (p:Osoba {ime: 'Petar'}) CREATE (m)-[:PRIJATELJ]->(p)");
    const sp = db.run("MATCH p = shortestPath((a:Osoba {ime: 'Ana'})-[:PRIJATELJ*..5]->(b:Osoba {ime: 'Petar'})) RETURN length(p) AS hops, size(nodes(p)) AS nc, size(relationships(p)) AS rc")[0];
    assert.equal(sp.rows.length, 1);
    assert.deepEqual(sp.rows[0], [2, 3, 2]);

    const all = db.run("MATCH p = allShortestPaths((a:Osoba {ime: 'Ana'})-[:PRIJATELJ*..5]->(b:Osoba {ime: 'Petar'})) RETURN length(p) AS hops")[0];
    assert.equal(all.rows.length, 2);
    assert.deepEqual(all.rows, [[2], [2]]);
});
