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
 * The aggregation framework: a pipeline of stages ($match, $group, $project, $sort, $unwind, $lookup, ...).
 *
 * @module     filter_dblab/engine/nosql/mongo_agg-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {isDoc, clone, compare, equals, typeName} from './values-lazy';
import {NosqlError} from './mongo_parse-lazy';
import {candidates, fieldValue, modifyPath, REMOVE} from './mongo_path-lazy';
import {evalExpr} from './mongo_expr-lazy';
import {matchDoc, sortDocs, projectDoc} from './mongo_query-lazy';

const ctxOf = (doc, vars = {}) => ({root: doc, vars});

const addKey = (list, v) => {
    if (!list.some((x) => equals(x, v))) {
        list.push(v);
    }
};

// The better of the state and a new value: order -1 keeps the smaller one, 1 the larger one.
const better = (state, value, order) => {
    if (value === undefined || value === null) {
        return state;
    }
    return state === undefined || compare(value, state) * order > 0 ? value : state;
};

// Accumulators of $group: name -> {init, step(state, value), done(state)}.
const ACCUMULATORS = {
    $sum: {init: () => 0, step: (s, v) => (typeof v === 'number' ? s + v : s), done: (s) => s},
    $avg: {init: () => ({n: 0, t: 0}), step: (s, v) => {
        if (typeof v === 'number') {
            s.n++;
            s.t += v;
        }
        return s;
    }, done: (s) => (s.n ? s.t / s.n : null)},
    $min: {init: () => undefined, step: (s, v) => better(s, v, -1), done: (s) => s ?? null},
    $max: {init: () => undefined, step: (s, v) => better(s, v, 1), done: (s) => s ?? null},
    $first: {init: () => ({set: false}), step: (s, v) => (s.set ? s : {set: true, v}), done: (s) => s.v ?? null},
    $last: {init: () => ({v: null}), step: (s, v) => ({v: v === undefined ? null : v}), done: (s) => s.v},
    $push: {init: () => [], step: (s, v) => {
        if (v !== undefined) {
            s.push(clone(v));
        }
        return s;
    }, done: (s) => s},
    $addToSet: {init: () => [], step: (s, v) => {
        if (v !== undefined) {
            addKey(s, clone(v));
        }
        return s;
    }, done: (s) => s},
    $count: {init: () => 0, step: (s) => s + 1, done: (s) => s},
    $stdDevPop: {init: () => [], step: (s, v) => {
        if (typeof v === 'number') {
            s.push(v);
        }
        return s;
    }, done: (s) => {
        if (!s.length) {
            return null;
        }
        const mean = s.reduce((a, b) => a + b, 0) / s.length;
        return Math.sqrt(s.reduce((a, b) => a + (b - mean) * (b - mean), 0) / s.length);
    }},
};

const group = (docs, spec) => {
    if (!('_id' in spec)) {
        throw new NosqlError("MongoServerError: a group specification must include an _id");
    }
    const fields = Object.keys(spec).filter((k) => k !== '_id');
    for (const f of fields) {
        const acc = isDoc(spec[f]) ? Object.keys(spec[f]) : [];
        if (acc.length !== 1 || !ACCUMULATORS[acc[0]]) {
            throw new NosqlError(`MongoServerError: The field '${f}' must be an accumulator object`);
        }
    }
    const groups = [];
    for (const doc of docs) {
        const key = evalExpr(spec._id, ctxOf(doc)) ?? null;
        let g = groups.find((x) => equals(x.key, key));
        if (!g) {
            g = {key, states: fields.map((f) => ACCUMULATORS[Object.keys(spec[f])[0]].init())};
            groups.push(g);
        }
        fields.forEach((f, i) => {
            const op = Object.keys(spec[f])[0];
            const arg = spec[f][op];
            const v = op === '$count' ? 1 : evalExpr(arg, ctxOf(doc));
            g.states[i] = ACCUMULATORS[op].step(g.states[i], v);
        });
    }
    return groups.map((g) => {
        const out = {_id: g.key};
        fields.forEach((f, i) => {
            out[f] = ACCUMULATORS[Object.keys(spec[f])[0]].done(g.states[i]);
        });
        return out;
    });
};

const unwind = (docs, spec) => {
    const path = typeof spec === 'string' ? spec : spec.path;
    if (typeof path !== 'string' || path[0] !== '$') {
        throw new NosqlError('MongoServerError: path option to $unwind stage should be prefixed with a $');
    }
    const keep = isDoc(spec) && spec.preserveNullAndEmptyArrays === true;
    const indexField = isDoc(spec) ? spec.includeArrayIndex : undefined;
    const parts = path.slice(1).split('.');
    const out = [];
    for (const doc of docs) {
        const value = fieldValue(doc, parts);
        if (Array.isArray(value) && value.length) {
            value.forEach((el, i) => {
                const copy = clone(doc);
                modifyPath(copy, parts, () => clone(el));
                if (indexField) {
                    modifyPath(copy, indexField.split('.'), () => i);
                }
                out.push(copy);
            });
        } else if (value !== undefined && value !== null && !Array.isArray(value)) {
            const copy = clone(doc);
            if (indexField) {
                modifyPath(copy, indexField.split('.'), () => null);
            }
            out.push(copy);
        } else if (keep) {
            const copy = clone(doc);
            if (Array.isArray(value)) {
                modifyPath(copy, parts, () => REMOVE, false);
            }
            if (indexField) {
                modifyPath(copy, indexField.split('.'), () => null);
            }
            out.push(copy);
        }
    }
    return out;
};

const lookupMatch = (doc, foreign, localField, foreignField) => {
    const mine = candidates(doc, localField);
    return foreign.filter((f) => {
        const theirs = candidates(f, foreignField);
        if (!mine.length) {
            return !theirs.length || theirs.some((t) => t === null);
        }
        return mine.some((m) => theirs.some((t) => equals(m, t)));
    });
};

const lookup = (docs, spec, env, vars) => {
    if (typeof spec.from !== 'string' || typeof spec.as !== 'string') {
        throw new NosqlError("MongoServerError: $lookup requires 'from' and 'as'");
    }
    const foreign = env.source(spec.from) ?? [];
    if (Array.isArray(spec.pipeline)) {
        const hasJoin = typeof spec.localField === 'string' && typeof spec.foreignField === 'string';
        return docs.map((doc) => {
            const subVars = {...vars};
            if (isDoc(spec.let)) {
                for (const k of Object.keys(spec.let)) {
                    subVars[k] = evalExpr(spec.let[k], ctxOf(doc, vars));
                }
            }
            const base = hasJoin ? lookupMatch(doc, foreign, spec.localField, spec.foreignField) : foreign;
            const matches = aggregate(base.map(clone), spec.pipeline, env, subVars);
            const copy = clone(doc);
            modifyPath(copy, spec.as.split('.'), () => matches);
            return copy;
        });
    }
    for (const k of ['localField', 'foreignField']) {
        if (typeof spec[k] !== 'string') {
            throw new NosqlError(`MongoServerError: $lookup requires '${k}' or 'pipeline'`);
        }
    }
    return docs.map((doc) => {
        const matches = lookupMatch(doc, foreign, spec.localField, spec.foreignField).map(clone);
        const copy = clone(doc);
        modifyPath(copy, spec.as.split('.'), () => matches);
        return copy;
    });
};

const graphLookupOne = (doc, pool, spec, vars) => {
    const startVal = evalExpr(spec.startWith, ctxOf(doc, vars));
    let frontier = [];
    if (Array.isArray(startVal)) {
        frontier = startVal;
    } else if (startVal !== undefined) {
        frontier = [startVal];
    }
    const maxDepth = typeof spec.maxDepth === 'number' ? spec.maxDepth : 100;
    const visited = new Set();
    const collected = [];
    for (let depth = 0; depth <= maxDepth && frontier.length; depth++) {
        const nextFrontier = [];
        for (const f of pool) {
            if (visited.has(f)) {
                continue;
            }
            const theirs = candidates(f, spec.connectToField);
            if (!frontier.some((v) => theirs.some((t) => equals(v, t)))) {
                continue;
            }
            visited.add(f);
            const copy = clone(f);
            if (typeof spec.depthField === 'string' && spec.depthField) {
                modifyPath(copy, spec.depthField.split('.'), () => depth);
            }
            collected.push(copy);
            for (const nextVal of candidates(f, spec.connectFromField)) {
                if (Array.isArray(nextVal)) {
                    nextVal.forEach((x) => addKey(nextFrontier, x));
                } else {
                    addKey(nextFrontier, nextVal);
                }
            }
        }
        frontier = nextFrontier;
    }
    return collected;
};

const graphLookup = (docs, spec, env, vars) => {
    for (const k of ['from', 'connectFromField', 'connectToField', 'as']) {
        if (typeof spec[k] !== 'string') {
            throw new NosqlError(`MongoServerError: $graphLookup requires '${k}'`);
        }
    }
    if (!('startWith' in spec)) {
        throw new NosqlError("MongoServerError: $graphLookup requires 'startWith'");
    }
    let pool = env.source(spec.from) ?? [];
    if (isDoc(spec.restrictSearchWithMatch)) {
        pool = pool.filter((f) => matchDoc(f, spec.restrictSearchWithMatch, vars));
    }
    return docs.map((doc) => {
        const copy = clone(doc);
        modifyPath(copy, spec.as.split('.'), () => graphLookupOne(doc, pool, spec, vars));
        return copy;
    });
};

const setFields = (docs, spec, vars = {}) => docs.map((doc) => {
    const copy = clone(doc);
    for (const k of Object.keys(spec)) {
        const v = evalExpr(spec[k], ctxOf(doc, vars));
        modifyPath(copy, k.split('.'), () => (v === undefined ? REMOVE : v));
    }
    return copy;
});

const bucketOf = (value, boundaries) => {
    for (let i = 0; i < boundaries.length - 1; i++) {
        if (compare(value, boundaries[i]) >= 0 && compare(value, boundaries[i + 1]) < 0) {
            return boundaries[i];
        }
    }
    return undefined;
};

const STAGES = {
    $match: (docs, spec, vars) => docs.filter((d) => matchDoc(d, spec, vars)),
    $project: (docs, spec) => docs.map((d) => projectDoc(d, spec, true)),
    $addFields: setFields,
    $set: setFields,
    $unset: (docs, spec) => docs.map((d) => {
        const copy = clone(d);
        for (const k of (Array.isArray(spec) ? spec : [spec])) {
            modifyPath(copy, String(k).split('.'), () => REMOVE, false);
        }
        return copy;
    }),
    $sort: (docs, spec) => sortDocs([...docs], spec),
    $limit: (docs, n) => docs.slice(0, n),
    $skip: (docs, n) => docs.slice(n),
    $count: (docs, name) => (docs.length ? [{[name]: docs.length}] : []),
    $group: group,
    $unwind: unwind,
    $sortByCount: (docs, expr) => sortDocs(group(docs, {_id: expr, count: {$sum: 1}}), {count: -1}),
    $replaceRoot: (docs, spec) => docs.map((d) => {
        const v = evalExpr(spec.newRoot, ctxOf(d));
        if (!isDoc(v)) {
            throw new NosqlError(`MongoServerError: 'newRoot' expression must evaluate to an object, but resulting value was: ` +
                `${typeName(v)}`);
        }
        return clone(v);
    }),
    $bucket: (docs, spec) => {
        const groups = [];
        for (const d of docs) {
            const b = bucketOf(evalExpr(spec.groupBy, ctxOf(d)), spec.boundaries);
            const key = b === undefined ? spec.default : b;
            if (key !== undefined) {
                groups.push({...d, __bucket: key});
            }
        }
        const out = {_id: '$__bucket', ...(spec.output ?? {count: {$sum: 1}})};
        const grouped = group(groups, out);
        return sortDocs(grouped, {_id: 1});
    },
};

STAGES.$replaceWith = (docs, spec) => STAGES.$replaceRoot(docs, {newRoot: spec});

/**
 * Run a pipeline.
 *
 * @param {Array<Object>} input The documents of the collection (not changed)
 * @param {Array<Object>} pipeline The stages
 * @param {{source: Function, out: Function}} env source(name) gives the documents of another collection,
 *                                               out(name, docs) writes them ($out)
 * @param {Object} [vars={}] Aggregation variables (from $lookup let)
 * @returns {Array<Object>} The result documents
 */
export const aggregate = (input, pipeline, env, vars = {}) => {
    if (!Array.isArray(pipeline)) {
        throw new NosqlError('MongoServerError: the pipeline must be an array of stages');
    }
    let docs = input;
    for (const stage of pipeline) {
        const keys = isDoc(stage) ? Object.keys(stage) : [];
        if (keys.length !== 1) {
            throw new NosqlError('MongoServerError: A pipeline stage specification object must contain exactly one field.');
        }
        const name = keys[0];
        const spec = stage[name];
        if (name === '$lookup') {
            docs = lookup(docs, spec, env, vars);
        } else if (name === '$graphLookup') {
            docs = graphLookup(docs, spec, env, vars);
        } else if (name === '$facet') {
            const facets = {};
            for (const f of Object.keys(spec)) {
                facets[f] = aggregate(docs, spec[f], env, vars);
            }
            docs = [facets];
        } else if (name === '$out') {
            env.out(spec, docs.map(clone));
            docs = [];
        } else if (STAGES[name]) {
            docs = STAGES[name](docs, spec, vars);
        } else {
            throw new NosqlError(`MongoServerError: Unrecognized pipeline stage name: '${name}'`);
        }
    }
    return docs;
};
