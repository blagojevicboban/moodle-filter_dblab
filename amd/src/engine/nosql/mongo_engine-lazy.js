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
 * The document database (MongoDB): collections in memory and the methods of db.collection (find, aggregate,
 * insertMany, updateOne, ...). The text of the student is read by mongo_parse, nothing is evaluated as JavaScript.
 *
 * @module     filter_dblab/engine/nosql/mongo_engine-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {isDoc, clone, equals, format, nextObjectId} from './values-lazy';
import {NosqlError, parseStatements} from './mongo_parse-lazy';
import {candidates} from './mongo_path-lazy';
import {matchDoc, sortDocs, projectDoc, applyUpdate, isOperatorUpdate, seedFromFilter} from './mongo_query-lazy';
import {aggregate} from './mongo_agg-lazy';

const DB_NAME = 'dblab';
const MAX_DOCS = 20000;

const needDoc = (v, what) => {
    if (!isDoc(v)) {
        throw new NosqlError(`MongoServerError: ${what} must be a document`);
    }
    return v;
};

/** The documents of a find, before they are projected. */
class Cursor {
    /**
     * @param {Array<Object>} docs The matching documents (copies)
     * @param {Object|undefined} projection The projection of find
     */
    constructor(docs, projection) {
        this.docs = docs;
        this.projection = projection;
        this.sortSpec = null;
        this.skipN = 0;
        this.limitN = 0;
    }

    /**
     * @returns {Array<Object>} The documents after sort, skip, limit and projection
     */
    toArray() {
        let docs = this.docs;
        if (this.sortSpec) {
            docs = sortDocs([...docs], this.sortSpec);
        }
        docs = docs.slice(this.skipN, this.limitN > 0 ? this.skipN + this.limitN : undefined);
        return this.projection ? docs.map((d) => projectDoc(d, this.projection)) : docs;
    }
}

/** A database in memory. */
export class MongoDatabase {
    constructor() {
        this.collections = new Map();
        this.indexes = new Map();
        this.idState = {n: 0};
    }

    /**
     * @param {string} name Collection name
     * @param {boolean} [create=false] Create the collection when it does not exist
     * @returns {Array<Object>|undefined} The documents
     */
    docsOf(name, create = false) {
        if (typeof name !== 'string' || !/^[^$\0]+$/.test(name)) {
            throw new NosqlError('MongoServerError: invalid collection name');
        }
        if (!this.collections.has(name) && create) {
            this.collections.set(name, []);
        }
        return this.collections.get(name);
    }

    /**
     * Names, sizes and the fields of the collections, for the schema tree.
     *
     * @returns {Array<{name: string, count: number, fields: string[]}>}
     */
    describe() {
        return [...this.collections.entries()].map(([name, docs]) => {
            const fields = [];
            for (const d of docs.slice(0, 200)) {
                for (const k of Object.keys(d)) {
                    if (!fields.includes(k)) {
                        fields.push(k);
                    }
                }
            }
            return {name, count: docs.length, fields};
        });
    }

    checkUnique(name, docs, doc, self) {
        const defs = [{name: '_id_', key: {_id: 1}, unique: true}, ...(this.indexes.get(name) ?? [])].filter((d) => d.unique);
        for (const def of defs) {
            const fields = Object.keys(def.key);
            const mine = fields.map((f) => candidates(doc, f)[0] ?? null);
            const clash = docs.some((other) => other !== self && other !== doc &&
                fields.every((f, i) => equals(candidates(other, f)[0] ?? null, mine[i])));
            if (clash) {
                const dup = fields.map((f, i) => `${f}: ${format(mine[i])}`).join(', ');
                throw new NosqlError(`MongoServerError: E11000 duplicate key error collection: ${DB_NAME}.${name} ` +
                    `index: ${def.name} dup key: { ${dup} }`);
            }
        }
    }

    insertDoc(name, input) {
        const docs = this.docsOf(name, true);
        if (docs.length >= MAX_DOCS) {
            throw new NosqlError(`MongoServerError: a collection of DBLab holds at most ${MAX_DOCS} documents`);
        }
        const src = clone(needDoc(input, 'the document to insert'));
        const doc = {_id: src._id === undefined ? nextObjectId(this.idState) : src._id};
        for (const k of Object.keys(src)) {
            if (k !== '_id') {
                doc[k] = src[k];
            }
        }
        this.checkUnique(name, docs, doc, null);
        docs.push(doc);
        return doc._id;
    }

    /**
     * Run the statements of a text. Stops at the first error; what ran before it stays.
     *
     * @param {string} text The statements
     * @returns {Array<{src: string, kind: string, value?: *, docs?: Array, message?: string}>}
     */
    run(text) {
        let statements;
        try {
            statements = parseStatements(text);
        } catch (e) {
            if (e instanceof NosqlError) {
                return [{src: '', kind: 'error', message: e.message}];
            }
            throw e;
        }
        const results = [];
        for (const st of statements) {
            try {
                results.push({src: st.src, ...this.exec(st)});
            } catch (e) {
                if (!(e instanceof NosqlError)) {
                    throw e;
                }
                results.push({src: st.src, kind: 'error', message: e.message});
                break;
            }
        }
        return results;
    }

    exec(st) {
        if (st.kind === 'show') {
            if (st.what === 'collections' || st.what === 'tables') {
                return {kind: 'text', text: [...this.collections.keys()].sort().join('\n')};
            }
            if (st.what === 'dbs') {
                return {kind: 'text', text: DB_NAME};
            }
            throw new NosqlError(`SyntaxError: show ${st.what ?? ''} is not supported (try show collections)`);
        }
        if (st.coll === null) {
            return this.execDb(st);
        }
        return this.execCollection(st);
    }

    execDb(st) {
        switch (st.method) {
            case 'getCollectionNames':
                return {kind: 'value', value: [...this.collections.keys()].sort()};
            case 'createCollection':
                this.docsOf(st.args[0], true);
                return {kind: 'value', value: {ok: 1}};
            case 'dropDatabase':
                this.collections.clear();
                this.indexes.clear();
                return {kind: 'value', value: {ok: 1, dropped: DB_NAME}};
            default:
                throw new NosqlError(`TypeError: db.${st.method} is not a function`);
        }
    }

    execCollection(st) {
        const READS = ['find', 'findOne', 'countDocuments', 'estimatedDocumentCount', 'distinct', 'aggregate'];
        const NO_FILTER = ['insertOne', 'insertMany', 'aggregate', 'createIndex', 'distinct', 'getIndexes', 'drop'];
        const {coll, method, args} = st;
        const docs = this.docsOf(coll) ?? [];
        const filter = NO_FILTER.includes(method) || args[0] === undefined ? {} : needDoc(args[0], 'the filter');
        const matching = () => docs.filter((d) => matchDoc(d, filter));
        return READS.includes(method) ? this.execRead(st, docs, filter, matching) : this.execWrite(st, docs, filter, matching);
    }

    execRead(st, docs, filter, matching) {
        const {method, args} = st;
        switch (method) {
            case 'find':
                return this.finish(new Cursor(matching().map(clone), args[1]), st);
            case 'findOne':
                return {kind: 'value', value: new Cursor(matching().slice(0, 1).map(clone), args[1]).toArray()[0] ?? null};
            case 'countDocuments':
                return {kind: 'value', value: matching().length};
            case 'estimatedDocumentCount':
                return {kind: 'value', value: docs.length};
            case 'distinct':
                return this.distinct(docs, args[0], args[1] ?? {});
            default:
                return {kind: 'docs', docs: aggregate(docs, args[0], {
                    source: (n) => this.docsOf(n) ?? [],
                    out: (n, result) => this.collections.set(n, result),
                })};
        }
    }

    execWrite(st, docs, filter, matching) {
        const {coll, method, args} = st;
        switch (method) {
            case 'insertOne': {
                const id = this.insertDoc(coll, args[0]);
                return {kind: 'value', value: {acknowledged: true, insertedId: id}};
            }
            case 'insertMany': {
                if (!Array.isArray(args[0])) {
                    throw new NosqlError('MongoServerError: insertMany needs an array of documents');
                }
                const ids = {};
                args[0].forEach((d, i) => {
                    ids[i] = this.insertDoc(coll, d);
                });
                return {kind: 'value', value: {acknowledged: true, insertedIds: ids}};
            }
            case 'updateOne':
            case 'updateMany':
            case 'replaceOne':
                return this.update(coll, docs, method, filter, args[1], args[2] ?? {});
            case 'deleteOne':
            case 'deleteMany': {
                const hit = method === 'deleteOne' ? matching().slice(0, 1) : matching();
                docs.splice(0, docs.length, ...docs.filter((d) => !hit.includes(d)));
                return {kind: 'value', value: {acknowledged: true, deletedCount: hit.length}};
            }
            case 'findOneAndUpdate':
            case 'findOneAndDelete':
                return this.findAnd(coll, docs, method, filter, args);
            case 'createIndex':
                return this.createIndex(coll, args[0], args[1] ?? {});
            case 'getIndexes':
                return {kind: 'value', value: [{v: 2, key: {_id: 1}, name: '_id_'}, ...(this.indexes.get(coll) ?? [])
                    .map((i) => ({v: 2, key: i.key, name: i.name, ...(i.unique ? {unique: true} : {})}))]};
            case 'drop':
                this.indexes.delete(coll);
                return {kind: 'value', value: this.collections.delete(coll)};
            default:
                throw new NosqlError(`TypeError: db.${coll}.${method} is not a function`);
        }
    }

    finish(cursor, st) {
        for (const link of st.chain) {
            const arg = link.args[0];
            switch (link.method) {
                case 'sort':
                    cursor.sortSpec = needDoc(arg, 'the sort');
                    break;
                case 'skip':
                    cursor.skipN = Number(arg) || 0;
                    break;
                case 'limit':
                    cursor.limitN = Number(arg) || 0;
                    break;
                case 'project':
                    cursor.projection = needDoc(arg, 'the projection');
                    break;
                case 'count':
                case 'size':
                    return {kind: 'value', value: cursor.toArray().length};
                case 'toArray':
                case 'pretty':
                    break;
                default:
                    throw new NosqlError(`TypeError: cursor.${link.method} is not a function`);
            }
        }
        return {kind: 'docs', docs: cursor.toArray()};
    }

    distinct(docs, field, filter) {
        if (typeof field !== 'string') {
            throw new NosqlError('MongoServerError: distinct needs the name of a field');
        }
        const out = [];
        for (const d of docs.filter((x) => matchDoc(x, filter))) {
            const found = candidates(d, field);
            const values = found.length && Array.isArray(found[0]) ? found.slice(1) : found;
            for (const v of values) {
                if (!out.some((x) => equals(x, v))) {
                    out.push(clone(v));
                }
            }
        }
        return {kind: 'value', value: out};
    }

    update(coll, docs, method, filter, update, options) {
        const wantsOperators = method !== 'replaceOne';
        if (update === undefined) {
            throw new NosqlError('MongoServerError: the update is missing');
        }
        if (wantsOperators && !isOperatorUpdate(update)) {
            throw new NosqlError('MongoServerError: Update document requires atomic operators (such as $set); ' +
                'use replaceOne to replace');
        }
        if (!wantsOperators && isOperatorUpdate(update)) {
            throw new NosqlError('MongoServerError: Replacement document must not contain atomic operators');
        }
        const hit = docs.filter((d) => matchDoc(d, filter));
        const targets = method === 'updateMany' ? hit : hit.slice(0, 1);
        let modified = 0;
        for (const target of targets) {
            const copy = clone(target);
            if (wantsOperators) {
                applyUpdate(copy, update, false, filter);
            } else {
                for (const k of Object.keys(copy)) {
                    delete copy[k];
                }
                Object.assign(copy, {_id: target._id}, clone(update));
            }
            this.checkUnique(coll, docs, copy, target);
            if (!equals(copy, target)) {
                modified++;
            }
            docs[docs.indexOf(target)] = copy;
        }
        const result = {acknowledged: true, matchedCount: hit.length && (method === 'updateMany' ? hit.length : 1),
            modifiedCount: modified, upsertedCount: 0};
        if (!targets.length && options.upsert === true) {
            const fresh = wantsOperators ? seedFromFilter(filter) : {};
            if (wantsOperators) {
                applyUpdate(fresh, update, true);
            } else {
                Object.assign(fresh, clone(update));
            }
            const id = this.insertDoc(coll, fresh);
            result.upsertedCount = 1;
            result.upsertedId = id;
        }
        return {kind: 'value', value: result};
    }

    findAnd(coll, docs, method, filter, args) {
        const target = docs.find((d) => matchDoc(d, filter));
        const options = (method === 'findOneAndUpdate' ? args[2] : args[1]) ?? {};
        if (method === 'findOneAndDelete') {
            if (target) {
                docs.splice(docs.indexOf(target), 1);
            }
            return {kind: 'value', value: target ? clone(target) : null};
        }
        if (!isOperatorUpdate(args[1])) {
            throw new NosqlError('MongoServerError: Update document requires atomic operators (such as $set)');
        }
        const before = target ? clone(target) : null;
        if (!target) {
            if (options.upsert === true) {
                const fresh = seedFromFilter(filter);
                applyUpdate(fresh, args[1], true);
                const id = this.insertDoc(coll, fresh);
                return {kind: 'value', value: options.returnDocument === 'after' ? clone(docs.find((d) => d._id === id)) : null};
            }
            return {kind: 'value', value: null};
        }
        const copy = clone(target);
        applyUpdate(copy, args[1], false, filter);
        this.checkUnique(coll, docs, copy, target);
        docs[docs.indexOf(target)] = copy;
        return {kind: 'value', value: options.returnDocument === 'after' ? clone(copy) : before};
    }

    createIndex(coll, key, options) {
        needDoc(key, 'the index key');
        this.docsOf(coll, true);
        const name = options.name ?? Object.keys(key).map((k) => `${k}_${key[k]}`).join('_');
        const list = this.indexes.get(coll) ?? [];
        if (!list.some((i) => i.name === name)) {
            const def = {name, key: clone(key), unique: options.unique === true};
            if (def.unique) {
                const docs = this.docsOf(coll);
                docs.forEach((d) => this.checkUnique(coll, docs, d, d));
            }
            list.push(def);
            this.indexes.set(coll, list);
        }
        return {kind: 'value', value: name};
    }
}
