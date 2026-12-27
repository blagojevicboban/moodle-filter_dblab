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
 * Node unit tests for the document model (MongoDB syntax): parser, find, update operators and aggregation.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (f) => import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/nosql', f)).href);
const {MongoDatabase} = await load('mongo_engine-lazy.js');
const {format} = await load('values-lazy.js');

const SEED = `
db.users.insertMany([
  {name: 'Ana', age: 31, city: 'Beograd', tags: ['a', 'b'], address: {zip: 11000}, scores: [80, 90]},
  {name: 'Marko', age: 24, city: 'Novi Sad', tags: ['b'], address: {zip: 21000}, scores: [70]},
  {name: 'Jelena', age: 45, city: 'Beograd', tags: [], scores: [95, 85, 75]},
  {name: 'Petar', age: 19, city: 'Niš', tags: ['c', 'a'], address: {zip: 18000}}
]);
db.orders.insertMany([
  {user: 'Ana', item: 'knjiga', qty: 2, price: 10},
  {user: 'Ana', item: 'olovka', qty: 10, price: 1},
  {user: 'Marko', item: 'knjiga', qty: 1, price: 10},
  {user: 'Petar', item: 'sveska', qty: 5, price: 3}
]);`;

const fresh = () => {
    const db = new MongoDatabase();
    const out = db.run(SEED);
    assert.equal(out.filter((r) => r.kind === 'error').length, 0, JSON.stringify(out));
    return db;
};
const docs = (db, text) => {
    const [r] = db.run(text);
    assert.equal(r.kind, 'docs', JSON.stringify(r));
    return r.docs;
};
const value = (db, text) => {
    const [r] = db.run(text);
    assert.equal(r.kind, 'value', JSON.stringify(r));
    return r.value;
};
const names = (list) => list.map((d) => d.name);

test('find with comparison, logical and array operators', () => {
    const db = fresh();
    assert.deepEqual(names(docs(db, 'db.users.find({age: {$gt: 24}})')), ['Ana', 'Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({age: {$gte: 19, $lt: 31}})')), ['Marko', 'Petar']);
    assert.deepEqual(names(docs(db, "db.users.find({city: 'Beograd', age: {$lt: 40}})")), ['Ana']);
    assert.deepEqual(names(docs(db, "db.users.find({$or: [{city: 'Niš'}, {age: {$gt: 40}}]})")), ['Jelena', 'Petar']);
    assert.deepEqual(names(docs(db, "db.users.find({city: {$in: ['Niš', 'Novi Sad']}})")), ['Marko', 'Petar']);
    assert.deepEqual(names(docs(db, "db.users.find({city: {$nin: ['Niš', 'Novi Sad']}})")), ['Ana', 'Jelena']);
    assert.deepEqual(names(docs(db, "db.users.find({tags: 'a'})")), ['Ana', 'Petar']);
    assert.deepEqual(names(docs(db, "db.users.find({tags: {$all: ['a', 'b']}})")), ['Ana']);
    assert.deepEqual(names(docs(db, 'db.users.find({tags: {$size: 0}})')), ['Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({address: {$exists: false}})')), ['Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({"address.zip": {$gt: 15000}})')), ['Marko', 'Petar']);
    assert.deepEqual(names(docs(db, 'db.users.find({name: /^j/i})')), ['Jelena']);
    assert.deepEqual(names(docs(db, "db.users.find({name: {$regex: 'a$'}})")), ['Ana', 'Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({scores: {$elemMatch: {$gt: 90}}})')), ['Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({$expr: {$gt: ["$age", 40]}})')), ['Jelena']);
    assert.deepEqual(names(docs(db, 'db.users.find({age: {$not: {$gt: 24}}})')), ['Marko', 'Petar']);
});

test('sort, skip, limit and projection', () => {
    const db = fresh();
    assert.deepEqual(names(docs(db, 'db.users.find().sort({age: -1}).limit(2)')), ['Jelena', 'Ana']);
    assert.deepEqual(names(docs(db, 'db.users.find().sort({age: 1}).skip(1).limit(2)')), ['Marko', 'Ana']);
    const [d] = docs(db, "db.users.find({name: 'Ana'}, {name: 1, 'address.zip': 1, _id: 0})");
    assert.deepEqual(d, {name: 'Ana', address: {zip: 11000}});
    const [e] = docs(db, "db.users.find({name: 'Ana'}, {tags: 0, scores: 0, address: 0})");
    assert.deepEqual(Object.keys(e), ['_id', 'name', 'age', 'city']);
    assert.equal(value(db, 'db.users.find({age: {$gt: 20}}).count()'), 3);
    assert.equal(value(db, 'db.users.countDocuments({city: "Beograd"})'), 2);
    assert.equal(value(db, "db.users.findOne({name: 'Marko'})").age, 24);
    assert.equal(value(db, "db.users.findOne({name: 'Nema'})"), null);
});

test('distinct and the documents get ObjectId identifiers', () => {
    const db = fresh();
    assert.deepEqual(value(db, 'db.users.distinct("city")'), ['Beograd', 'Novi Sad', 'Niš']);
    assert.deepEqual(value(db, 'db.users.distinct("tags")').sort(), ['a', 'b', 'c']);
    const [first] = docs(db, 'db.users.find()');
    assert.match(format(first._id), /^ObjectId\('[0-9a-f]{24}'\)$/);
});

test('insert, update operators and delete', () => {
    const db = fresh();
    assert.deepEqual(value(db, "db.users.updateOne({name: 'Ana'}, {$set: {age: 32, 'address.city': 'BG'}, $inc: {visits: 1}})"),
        {acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0});
    const [ana] = docs(db, "db.users.find({name: 'Ana'})");
    assert.equal(ana.age, 32);
    assert.equal(ana.visits, 1);
    assert.equal(ana.address.city, 'BG');
    db.run("db.users.updateOne({name: 'Ana'}, {$push: {tags: 'x'}, $unset: {city: ''}})");
    db.run("db.users.updateOne({name: 'Ana'}, {$addToSet: {tags: 'x'}})");
    const [ana2] = docs(db, "db.users.find({name: 'Ana'})");
    assert.deepEqual(ana2.tags, ['a', 'b', 'x']);
    assert.equal('city' in ana2, false);
    db.run("db.users.updateMany({}, {$inc: {age: 1}})");
    assert.deepEqual(docs(db, 'db.users.find().sort({age: 1})').map((d) => d.age), [20, 25, 33, 46]);
    db.run("db.users.updateOne({name: 'Marko'}, {$pull: {tags: 'b'}, $mul: {age: 2}})");
    assert.deepEqual(docs(db, "db.users.find({name: 'Marko'})")[0].tags, []);
    db.run("db.users.updateMany({scores: {$exists: true}}, {$inc: {'scores.$[]': 5}})");
    assert.deepEqual(docs(db, "db.users.find({name: 'Ana'})")[0].scores, [85, 95]);
    const up = value(db, "db.users.updateOne({name: 'Nova'}, {$set: {age: 1}, $setOnInsert: {x: 1}}, {upsert: true})");
    assert.equal(up.upsertedCount, 1);
    assert.deepEqual(docs(db, "db.users.find({name: 'Nova'}, {_id: 0})"), [{name: 'Nova', age: 1, x: 1}]);
    assert.equal(value(db, "db.users.replaceOne({name: 'Nova'}, {name: 'Nova', z: 2})").modifiedCount, 1);
    assert.deepEqual(docs(db, "db.users.find({name: 'Nova'}, {_id: 0})"), [{name: 'Nova', z: 2}]);
    assert.equal(value(db, "db.users.deleteOne({name: 'Nova'})").deletedCount, 1);
    assert.equal(value(db, "db.users.deleteMany({age: {$gt: 30}})").deletedCount, 3);
    assert.equal(value(db, 'db.users.countDocuments()'), 1);
});

test('errors are reported in the language of the server and stop the run', () => {
    const db = fresh();
    const [r] = db.run('db.users.find({age: {$foo: 1}})');
    assert.equal(r.kind, 'error');
    assert.match(r.message, /unknown operator: \$foo/);
    assert.match(db.run('db.users.updateOne({}, {age: 1})')[0].message, /atomic operators/);
    assert.match(db.run('db.users.find({a: )')[0].message, /SyntaxError/);
    assert.match(db.run("db.users.updateOne({name: 'Ana'}, {$inc: {name: 1}})")[0].message, /non-numeric/);
    const two = db.run('db.users.find({age: {$foo: 1}}); db.users.find()');
    assert.equal(two.length, 1);
    db.run("db.users.createIndex({name: 1}, {unique: true})");
    assert.match(db.run("db.users.insertOne({name: 'Ana'})")[0].message, /E11000 duplicate key/);
    const id = value(db, 'db.t.insertOne({_id: 1})').insertedId;
    assert.equal(id, 1);
    assert.match(db.run('db.t.insertOne({_id: 1})')[0].message, /E11000/);
});

test('aggregate: match, group, sort, project, limit', () => {
    const db = fresh();
    const out = docs(db, `db.orders.aggregate([
      {$group: {_id: '$user', total: {$sum: {$multiply: ['$qty', '$price']}}, n: {$sum: 1}, items: {$push: '$item'}}},
      {$sort: {total: -1}}
    ])`);
    assert.deepEqual(out, [
        {_id: 'Ana', total: 30, n: 2, items: ['knjiga', 'olovka']},
        {_id: 'Petar', total: 15, n: 1, items: ['sveska']},
        {_id: 'Marko', total: 10, n: 1, items: ['knjiga']},
    ]);
    const avg = docs(db, 'db.orders.aggregate([{$group: {_id: null, avg: {$avg: "$price"}, max: {$max: "$qty"}, min: {$min: "$qty"}}}])');
    assert.deepEqual(avg, [{_id: null, avg: 6, max: 10, min: 1}]);
    const proj = docs(db, `db.orders.aggregate([
      {$match: {qty: {$gte: 2}}},
      {$project: {_id: 0, user: 1, sum: {$multiply: ['$qty', '$price']}, label: {$concat: ['$user', ':', '$item']}}},
      {$sort: {sum: -1}}, {$limit: 2}])`);
    assert.deepEqual(proj, [{user: 'Ana', sum: 20, label: 'Ana:knjiga'}, {user: 'Petar', sum: 15, label: 'Petar:sveska'}]
        );
    assert.deepEqual(docs(db, 'db.orders.aggregate([{$count: "n"}])'), [{n: 4}]);
    assert.deepEqual(docs(db, 'db.orders.aggregate([{$sortByCount: "$item"}])')[0], {_id: 'knjiga', count: 2});
});

test('aggregate: unwind, lookup, addFields, cond and arrays', () => {
    const db = fresh();
    const tags = docs(db, 'db.users.aggregate([{$unwind: "$tags"}, {$group: {_id: "$tags", n: {$sum: 1}}}, {$sort: {_id: 1}}])');
    assert.deepEqual(tags, [{_id: 'a', n: 2}, {_id: 'b', n: 2}, {_id: 'c', n: 1}]);
    const keep = docs(db, 'db.users.aggregate([{$unwind: {path: "$tags", preserveNullAndEmptyArrays: true}}, {$count: "n"}])');
    assert.deepEqual(keep, [{n: 6}]);
    const joined = docs(db, `db.users.aggregate([
      {$lookup: {from: 'orders', localField: 'name', foreignField: 'user', as: 'orders'}},
      {$project: {_id: 0, name: 1, n: {$size: '$orders'}}}, {$sort: {n: -1, name: 1}}])`);
    assert.deepEqual(joined, [{name: 'Ana', n: 2}, {name: 'Marko', n: 1}, {name: 'Petar', n: 1}, {name: 'Jelena', n: 0}]);
    const added = docs(db, `db.users.aggregate([
      {$addFields: {group: {$cond: [{$gte: ['$age', 30]}, 'senior', 'junior']}, best: {$max: '$scores'}}},
      {$project: {_id: 0, name: 1, group: 1, best: 1}}, {$sort: {name: 1}}])`);
    assert.deepEqual(added[0], {name: 'Ana', group: 'senior', best: 90});
    assert.deepEqual(added[2], {name: 'Marko', group: 'junior', best: 70});
    const mapped = docs(db, `db.users.aggregate([{$match: {name: 'Ana'}}, {$project: {_id: 0,
      doubled: {$map: {input: '$scores', as: 's', in: {$multiply: ['$$s', 2]}}},
      good: {$filter: {input: '$scores', as: 's', cond: {$gt: ['$$s', 85]}}}}}])`);
    assert.deepEqual(mapped, [{doubled: [160, 180], good: [90]}]);
    assert.deepEqual(docs(db, 'db.orders.aggregate([{$match: {user: "Ana"}}, {$group: {_id: null, c: {$count: {}}}}])')[0].c, 2);
});

test('mongosh style output and other commands', () => {
    const db = fresh();
    assert.equal(format({a: 1, b: 'x', c: [1, 2], d: null}), "{ a: 1, b: 'x', c: [ 1, 2 ], d: null }");
    assert.equal(db.run('show collections')[0].text, 'orders\nusers');
    assert.deepEqual(value(db, 'db.getCollectionNames()'), ['orders', 'users']);
    assert.equal(value(db, 'db.users.drop()'), true);
    assert.deepEqual(db.describe().map((c) => [c.name, c.count]), [['orders', 4]]);
    const dates = new MongoDatabase();
    dates.run("db.e.insertMany([{d: ISODate('2024-03-05T10:00:00Z')}, {d: new Date('2025-01-02')}])");
    assert.deepEqual(docs(dates, 'db.e.aggregate([{$project: {_id: 0, y: {$year: "$d"}, m: {$month: "$d"}}}])'),
        [{y: 2024, m: 3}, {y: 2025, m: 1}]);
    assert.equal(docs(dates, "db.e.find({d: {$gt: ISODate('2024-12-31')}})").length, 1);
});

test('positional $ update, $lookup with pipeline and $graphLookup', () => {
    const db = new MongoDatabase();
    db.run(`db.students.insertMany([
      {_id: 1, name: 'Ana', grades: [{sub: 'Math', val: 4}, {sub: 'SQL', val: 3}], tags: ['a', 'b']},
      {_id: 2, name: 'Marko', grades: [{sub: 'SQL', val: 5}], tags: ['c']}
    ])`);
    db.run(`db.students.updateOne({_id: 1, 'grades.sub': 'SQL'}, {$set: {'grades.$.val': 5}})`);
    assert.deepEqual(docs(db, 'db.students.find({_id: 1}, {_id: 0, grades: 1})')[0].grades,
        [{sub: 'Math', val: 4}, {sub: 'SQL', val: 5}]);
    db.run(`db.students.updateOne({_id: 1, tags: 'b'}, {$set: {'tags.$': 'db'}})`);
    assert.deepEqual(docs(db, 'db.students.find({_id: 1}, {_id: 0, tags: 1})')[0].tags, ['a', 'db']);

    const base = fresh();
    const pipe = docs(base, `db.users.aggregate([
      {$match: {name: 'Ana'}},
      {$lookup: {
        from: 'orders',
        let: {uname: '$name'},
        pipeline: [
          {$match: {$expr: {$and: [{$eq: ['$user', '$$uname']}, {$gte: ['$price', 5]}]}}},
          {$project: {_id: 0, item: 1, price: 1}}
        ],
        as: 'bigOrders'
      }},
      {$project: {_id: 0, name: 1, bigOrders: 1}}
    ])`);
    assert.deepEqual(pipe, [{name: 'Ana', bigOrders: [{item: 'knjiga', price: 10}]}]);

    const org = new MongoDatabase();
    org.run(`db.emp.insertMany([
      {name: 'CEO', reportsTo: null},
      {name: 'VP', reportsTo: 'CEO'},
      {name: 'Lead', reportsTo: 'VP'},
      {name: 'Dev', reportsTo: 'Lead'}
    ])`);
    const chain = docs(org, `db.emp.aggregate([
      {$match: {name: 'Dev'}},
      {$graphLookup: {
        from: 'emp',
        startWith: '$reportsTo',
        connectFromField: 'reportsTo',
        connectToField: 'name',
        as: 'managers',
        depthField: 'level'
      }},
      {$project: {_id: 0, name: 1, managers: 1}}
    ])`);
    assert.deepEqual(chain[0].managers.map((m) => [m.name, m.level]), [['Lead', 0], ['VP', 1], ['CEO', 2]]);
});
