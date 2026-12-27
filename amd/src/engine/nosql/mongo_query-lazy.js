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
 * Queries of the document model: the filter of find (match), the projection, the sort and the update operators.
 *
 * @module     filter_dblab/engine/nosql/mongo_query-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {isDoc, clone, compare, equals, typeRank, typeName, format} from './values-lazy';
import {NosqlError} from './mongo_parse-lazy';
import {candidates, fieldValue, modifyPath, REMOVE} from './mongo_path-lazy';
import {evalExpr, truthy} from './mongo_expr-lazy';

const isOperatorObject = (v) => isDoc(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => k[0] === '$');

const eqMatch = (cands, v) => {
    if (v instanceof RegExp) {
        return cands.some((c) => typeof c === 'string' && new RegExp(v.source, v.flags.replace('g', '')).test(c));
    }
    if (cands.length === 0) {
        return v === null || v === undefined;
    }
    return cands.some((c) => equals(c, v));
};

const TYPE_CODES = {'1': 'double', '2': 'string', '3': 'object', '4': 'array', '7': 'objectId', '8': 'bool', '9': 'date',
    '10': 'null', '16': 'int', '18': 'long', '19': 'decimal'};

const typeMatch = (c, wanted) => {
    const name = typeof wanted === 'number' ? TYPE_CODES[wanted] : wanted;
    const actual = typeName(c);
    if (name === 'number') {
        return typeof c === 'number';
    }
    if (name === 'long' || name === 'decimal') {
        return typeof c === 'number' && Number.isInteger(c);
    }
    return actual === name;
};

const compareOp = (cands, v, test) => cands.some((c) => typeRank(c) === typeRank(v) && test(compare(c, v)));

const regexOf = (cond) => {
    const src = cond.$regex;
    return src instanceof RegExp ? new RegExp(src.source, (cond.$options ?? src.flags).replace(/[^imsu]/g, '')) :
        new RegExp(src, (cond.$options ?? '').replace(/[^imsu]/g, ''));
};

// One operator of a condition: name, argument, candidate values of the field -> true or false.
const OPERATORS = {
    $eq: (cands, v) => eqMatch(cands, v),
    $ne: (cands, v) => !eqMatch(cands, v),
    $gt: (cands, v) => compareOp(cands, v, (c) => c > 0),
    $gte: (cands, v) => compareOp(cands, v, (c) => c >= 0),
    $lt: (cands, v) => compareOp(cands, v, (c) => c < 0),
    $lte: (cands, v) => compareOp(cands, v, (c) => c <= 0),
    $in: (cands, list) => {
        if (!Array.isArray(list)) {
            throw new NosqlError('MongoServerError: $in needs an array');
        }
        return list.some((v) => eqMatch(cands, v));
    },
    $nin: (cands, list) => {
        if (!Array.isArray(list)) {
            throw new NosqlError('MongoServerError: $nin needs an array');
        }
        return !list.some((v) => eqMatch(cands, v));
    },
    $exists: (cands, v) => (cands.length > 0) === truthy(v),
    $type: (cands, v) => cands.some((c) => (Array.isArray(v) ? v : [v]).some((t) => typeMatch(c, t))),
    $regex: (cands, v, cond) => {
        const re = regexOf(cond);
        return cands.some((c) => typeof c === 'string' && re.test(c));
    },
    $options: () => true,
    $not: (cands, v) => !matchCondition(cands, v),
    $all: (cands, list) => list.length > 0 && list.every((v) => (isDoc(v) && v.$elemMatch ?
        OPERATORS.$elemMatch(cands, v.$elemMatch) : eqMatch(cands, v))),
    $size: (cands, n) => cands.some((c) => Array.isArray(c) && c.length === n),
    $elemMatch: (cands, spec) => cands.filter(Array.isArray).some((arr) => arr.some((el) => (isOperatorObject(spec) ?
        matchCondition([el], spec) : (isDoc(el) && matchDoc(el, spec))))),
    $mod: (cands, v) => cands.some((c) => typeof c === 'number' && c % v[0] === v[1]),
};

const matchCondition = (cands, cond) => {
    if (cond instanceof RegExp) {
        return eqMatch(cands, cond);
    }
    if (!isOperatorObject(cond)) {
        return eqMatch(cands, cond);
    }
    return Object.keys(cond).every((op) => {
        if (!OPERATORS[op]) {
            throw new NosqlError(`MongoServerError: unknown operator: ${op}`);
        }
        return OPERATORS[op](cands, cond[op], cond);
    });
};

/**
 * Does the document satisfy the filter?
 *
 * @param {Object} doc The document
 * @param {Object} filter The filter of find
 * @param {Object} [vars={}] Aggregation variables (for $expr in $lookup pipelines)
 * @returns {boolean}
 */
export const matchDoc = (doc, filter, vars = {}) => {
    if (!isDoc(filter)) {
        throw new NosqlError('MongoServerError: the filter must be a document');
    }
    return Object.keys(filter).every((key) => {
        const cond = filter[key];
        if (key === '$and' || key === '$or' || key === '$nor') {
            if (!Array.isArray(cond) || !cond.length) {
                throw new NosqlError(`MongoServerError: ${key} must be a nonempty array`);
            }
            if (key === '$and') {
                return cond.every((f) => matchDoc(doc, f, vars));
            }
            return key === '$or' ? cond.some((f) => matchDoc(doc, f, vars)) : !cond.some((f) => matchDoc(doc, f, vars));
        }
        if (key === '$expr') {
            return truthy(evalExpr(cond, {root: doc, vars}));
        }
        if (key[0] === '$') {
            throw new NosqlError(`MongoServerError: unknown top level operator: ${key}`);
        }
        return matchCondition(candidates(doc, key), cond);
    });
};

/**
 * Sort documents in place by a sort specification.
 *
 * @param {Array<Object>} docs The documents
 * @param {Object} spec {field: 1 | -1, ...}
 * @returns {Array<Object>} The same array
 */
export const sortDocs = (docs, spec) => {
    const keys = Object.keys(spec);
    for (const k of keys) {
        if (spec[k] !== 1 && spec[k] !== -1) {
            throw new NosqlError('MongoServerError: $sort key ordering must be 1 (for ascending) or -1 (for descending)');
        }
    }
    const parts = keys.map((k) => k.split('.'));
    return docs.sort((a, b) => {
        for (let i = 0; i < keys.length; i++) {
            const c = compare(fieldValue(a, parts[i]), fieldValue(b, parts[i]));
            if (c !== 0) {
                return c * spec[keys[i]];
            }
        }
        return 0;
    });
};

const flattenSpec = (spec, prefix = '', out = {}) => {
    for (const k of Object.keys(spec)) {
        const v = spec[k];
        if (isDoc(v) && !isOperatorObject(v) && Object.keys(v).length) {
            flattenSpec(v, `${prefix}${k}.`, out);
        } else {
            out[prefix + k] = v;
        }
    }
    return out;
};

const pickInto = (src, parts, dst) => {
    if (Array.isArray(src)) {
        const out = Array.isArray(dst) ? dst : src.map(() => undefined);
        src.forEach((e, i) => {
            if (isDoc(e) || Array.isArray(e)) {
                out[i] = pickInto(e, parts, out[i]);
            }
        });
        return out;
    }
    if (!isDoc(src) || !Object.prototype.hasOwnProperty.call(src, parts[0])) {
        return dst;
    }
    const out = isDoc(dst) ? dst : {};
    out[parts[0]] = parts.length === 1 ? clone(src[parts[0]]) : pickInto(src[parts[0]], parts.slice(1), out[parts[0]]);
    return out;
};

const isFlag = (v) => v === 0 || v === 1 || v === true || v === false;
const isOff = (v) => v === 0 || v === false;

const projectExclusion = (doc, keys) => {
    const out = clone(doc);
    for (const k of keys) {
        modifyPath(out, k.split('.'), () => REMOVE, false);
    }
    return out;
};

// The fields keep the order of the document; the ones that are not in it follow.
const inDocOrder = (doc, picked) => {
    const ordered = {};
    for (const k of Object.keys(doc)) {
        if (k in picked) {
            ordered[k] = picked[k];
        }
    }
    return Object.assign(ordered, picked);
};

/**
 * Apply a projection: inclusion (field: 1), exclusion (field: 0) or, with expressions, a computed field.
 *
 * @param {Object} doc The document
 * @param {Object} spec The projection
 * @param {boolean} [allowExpr=false] Expressions are allowed (stage $project)
 * @returns {Object} A new document
 */
export const projectDoc = (doc, spec, allowExpr = false) => {
    const flat = flattenSpec(spec);
    const keys = Object.keys(flat);
    const others = keys.filter((k) => k !== '_id');
    if (!keys.length) {
        return clone(doc);
    }
    if ((others.length && others.every((k) => isOff(flat[k]))) || (!others.length && isOff(flat._id))) {
        return projectExclusion(doc, keys);
    }
    if (!allowExpr && others.some((k) => !isFlag(flat[k]))) {
        throw new NosqlError('MongoServerError: Cannot do a projection with an expression here; use aggregate and $project');
    }
    let picked = {};
    if (!isOff(flat._id) && Object.prototype.hasOwnProperty.call(doc, '_id')) {
        picked._id = clone(doc._id);
    }
    for (const k of others.filter((x) => isFlag(flat[x]))) {
        picked = pickInto(doc, k.split('.'), picked);
    }
    const ordered = inDocOrder(doc, picked);
    for (const k of others.filter((x) => !isFlag(flat[x]))) {
        const v = evalExpr(flat[k], {root: doc, vars: {}});
        if (v !== undefined) {
            modifyPath(ordered, k.split('.'), () => v);
        }
    }
    return ordered;
};

const UPDATE_OPS = ['$set', '$unset', '$inc', '$mul', '$min', '$max', '$rename', '$push', '$addToSet', '$pull', '$pop',
    '$currentDate', '$setOnInsert'];

/**
 * @param {Object} update The second argument of an update
 * @returns {boolean} True for a document with operators; false for a replacement document
 */
export const isOperatorUpdate = (update) => isDoc(update) && Object.keys(update).length > 0 &&
    Object.keys(update).every((k) => k[0] === '$');

const numeric = (v, op, key) => {
    if (typeof v !== 'number') {
        throw new NosqlError(`MongoServerError: Cannot apply ${op} to a value of non-numeric type. ` +
            `{_id: ...} has the field '${key}' of non-numeric type ${typeName(v)}`);
    }
    return v;
};

const arrayAt = (old, op, key) => {
    if (old === undefined) {
        return [];
    }
    if (!Array.isArray(old)) {
        throw new NosqlError(`MongoServerError: The field '${key}' must be an array but is of type ${typeName(old)} ` +
            `in document {_id: ...} (${op})`);
    }
    return old;
};

const popOf = (list, end) => (end === -1 ? list.slice(1) : list.slice(0, -1));

const eachOf = (v) => (isDoc(v) && Array.isArray(v.$each) ? v.$each : [v]);

const pullMatches = (el, cond) => {
    if (isDoc(cond) && !isOperatorObject(cond)) {
        return isDoc(el) && matchDoc(el, cond);
    }
    return matchCondition([el], cond);
};

const collectFilterClauses = (filter, arrayPath, out) => {
    if (!isDoc(filter)) {
        return;
    }
    for (const k of Object.keys(filter)) {
        if (k === '$and' && Array.isArray(filter[k])) {
            filter[k].forEach((sub) => collectFilterClauses(sub, arrayPath, out));
        } else if (k === arrayPath) {
            out.push({subPath: '', cond: filter[k]});
        } else if (k.startsWith(arrayPath + '.')) {
            out.push({subPath: k.slice(arrayPath.length + 1), cond: filter[k]});
        }
    }
};

const elementMatchesClause = (el, {subPath, cond}) => {
    if (subPath) {
        return isDoc(el) && matchCondition(candidates(el, subPath), cond);
    }
    if (isDoc(cond) && '$elemMatch' in cond) {
        const spec = cond.$elemMatch;
        return isOperatorObject(spec) ? matchCondition([el], spec) : (isDoc(el) && matchDoc(el, spec));
    }
    return matchCondition([el], cond);
};

const resolvePositionalParts = (doc, parts, filter) => {
    const idx = parts.indexOf('$');
    if (idx < 0) {
        return parts;
    }
    const arrayParts = parts.slice(0, idx);
    const arr = fieldValue(doc, arrayParts);
    const clauses = [];
    collectFilterClauses(filter, arrayParts.join('.'), clauses);
    const hit = Array.isArray(arr) && clauses.length
        ? arr.findIndex((el) => clauses.every((cl) => elementMatchesClause(el, cl)))
        : -1;
    if (hit < 0) {
        throw new NosqlError('MongoServerError: The positional operator did not find the match needed from the query.');
    }
    return [...arrayParts, String(hit), ...parts.slice(idx + 1)];
};

const applyOne = (doc, op, key, arg, inserting, filter) => {
    const parts = resolvePositionalParts(doc, key.split('.'), filter);
    if (key === '_id' && op !== '$setOnInsert') {
        throw new NosqlError("MongoServerError: Performing an update on the path '_id' would modify the immutable field '_id'");
    }
    switch (op) {
        case '$set':
            modifyPath(doc, parts, () => clone(arg));
            break;
        case '$setOnInsert':
            if (inserting) {
                modifyPath(doc, parts, () => clone(arg));
            }
            break;
        case '$unset':
            modifyPath(doc, parts, () => REMOVE, false);
            break;
        case '$inc':
            modifyPath(doc, parts, (old) => numeric(arg, '$inc', key) + (old === undefined ? 0 : numeric(old, '$inc', key)));
            break;
        case '$mul':
            modifyPath(doc, parts, (old) => (old === undefined ? 0 : numeric(old, '$mul', key) * numeric(arg, '$mul', key)));
            break;
        case '$min':
            modifyPath(doc, parts, (old) => (old === undefined || compare(arg, old) < 0 ? clone(arg) : old));
            break;
        case '$max':
            modifyPath(doc, parts, (old) => (old === undefined || compare(arg, old) > 0 ? clone(arg) : old));
            break;
        case '$push':
            modifyPath(doc, parts, (old) => [...arrayAt(old, '$push', key), ...eachOf(arg).map(clone)]);
            break;
        case '$addToSet':
            modifyPath(doc, parts, (old) => {
                const list = [...arrayAt(old, '$addToSet', key)];
                for (const v of eachOf(arg)) {
                    if (!list.some((x) => equals(x, v))) {
                        list.push(clone(v));
                    }
                }
                return list;
            });
            break;
        case '$pull':
            modifyPath(doc, parts, (old) => (old === undefined ? old : arrayAt(old, '$pull', key)
                .filter((el) => !pullMatches(el, arg))), false);
            break;
        case '$pop':
            modifyPath(doc, parts, (old) => (old === undefined ? old : popOf(arrayAt(old, '$pop', key), arg)), false);
            break;
        case '$currentDate':
            modifyPath(doc, parts, () => new Date());
            break;
        case '$rename': {
            const from = candidates(doc, key);
            if (from.length) {
                const value = clone(from[0]);
                modifyPath(doc, parts, () => REMOVE, false);
                modifyPath(doc, String(arg).split('.'), () => value);
            }
            break;
        }
        default:
            break;
    }
};

/**
 * Apply an update document ($set, $inc, ...) to a document in place.
 *
 * @param {Object} doc The document to change
 * @param {Object} update The update with operators
 * @param {boolean} [inserting=false] The document is being inserted by an upsert ($setOnInsert applies)
 * @param {?Object} [filter=null] Query filter for resolving the positional $ operator
 */
export const applyUpdate = (doc, update, inserting = false, filter = null) => {
    for (const op of Object.keys(update)) {
        if (!UPDATE_OPS.includes(op)) {
            throw new NosqlError(`MongoServerError: Unknown modifier: ${op}. Expected a valid update modifier or pipeline-style ` +
                'update specified as an array');
        }
        if (!isDoc(update[op])) {
            throw new NosqlError(`MongoServerError: Modifiers operate on fields but we found type ${typeName(update[op])} ` +
                `instead (${op}: ${format(update[op])})`);
        }
        for (const key of Object.keys(update[op])) {
            applyOne(doc, op, key, update[op][key], inserting, filter);
        }
    }
};

/**
 * The equality conditions of a filter become the fields of a document inserted by an upsert.
 *
 * @param {Object} filter The filter
 * @returns {Object} Fields
 */
export const seedFromFilter = (filter) => {
    const out = {};
    for (const k of Object.keys(filter)) {
        if (k[0] !== '$' && !isOperatorObject(filter[k]) && !(filter[k] instanceof RegExp)) {
            modifyPath(out, k.split('.'), () => clone(filter[k]));
        } else if (isDoc(filter[k]) && '$eq' in filter[k]) {
            modifyPath(out, k.split('.'), () => clone(filter[k].$eq));
        }
    }
    return out;
};
