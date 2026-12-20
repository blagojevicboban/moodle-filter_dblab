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
 * Completion candidates for the editors of the non-relational models: MongoDB shell syntax, Redis commands and Cypher.
 * Pure functions, no DOM, so Node tests can run them.
 *
 * @module     filter_dblab/ui/nosql_complete-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const LIMIT = 12;

const MONGO_DB_METHODS = ['getCollectionNames', 'createCollection', 'dropDatabase'];

const MONGO_METHODS = [
    'find', 'findOne', 'countDocuments', 'estimatedDocumentCount', 'distinct', 'aggregate',
    'insertOne', 'insertMany', 'updateOne', 'updateMany', 'replaceOne', 'deleteOne', 'deleteMany',
    'findOneAndUpdate', 'findOneAndDelete', 'createIndex', 'getIndexes', 'drop',
];

const MONGO_CURSOR = ['sort', 'skip', 'limit', 'project', 'count', 'size', 'toArray', 'pretty'];

const MONGO_OPERATORS = [
    // Query.
    '$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$nin', '$and', '$or', '$nor', '$not', '$exists', '$type', '$regex',
    '$options', '$all', '$elemMatch', '$size', '$mod', '$expr',
    // Update.
    '$set', '$unset', '$inc', '$mul', '$min', '$max', '$rename', '$currentDate', '$setOnInsert', '$push', '$pull', '$pop',
    '$addToSet', '$each',
    // Aggregation stages.
    '$match', '$group', '$project', '$sort', '$limit', '$skip', '$unwind', '$lookup', '$count', '$addFields', '$facet',
    '$bucket', '$sortByCount', '$replaceRoot', '$replaceWith', '$out',
    // Accumulators and expressions.
    '$sum', '$avg', '$first', '$last', '$cond', '$ifNull', '$switch', '$concat', '$substr', '$toUpper', '$toLower', '$trim',
    '$split', '$add', '$subtract', '$multiply', '$divide', '$round', '$floor', '$ceil', '$abs', '$filter', '$map', '$reduce',
    '$arrayElemAt', '$concatArrays', '$mergeObjects', '$slice', '$year', '$month', '$dayOfMonth', '$dateToString', '$toInt',
    '$toString', '$toDate',
];

export const REDIS_COMMANDS = [
    'PING', 'ECHO', 'SET', 'SETNX', 'SETEX', 'GET', 'GETDEL', 'GETSET', 'MSET', 'MGET', 'APPEND', 'STRLEN', 'INCR', 'DECR',
    'INCRBY', 'DECRBY', 'DEL', 'EXISTS', 'TYPE', 'EXPIRE', 'PEXPIRE', 'TTL', 'PTTL', 'PERSIST', 'KEYS', 'SCAN', 'RENAME',
    'DBSIZE', 'FLUSHALL', 'FLUSHDB', 'ADVANCE', 'HSET', 'HMSET', 'HGET', 'HMGET', 'HGETALL', 'HDEL', 'HEXISTS', 'HKEYS',
    'HVALS', 'HLEN', 'HINCRBY', 'LPUSH', 'RPUSH', 'LPOP', 'RPOP', 'LLEN', 'LRANGE', 'LINDEX', 'LREM', 'LTRIM', 'SADD', 'SREM',
    'SMEMBERS', 'SISMEMBER', 'SCARD', 'SUNION', 'SINTER', 'SDIFF', 'ZADD', 'ZREM', 'ZSCORE', 'ZINCRBY', 'ZCARD', 'ZRANK',
    'ZREVRANK', 'ZRANGE', 'ZREVRANGE', 'ZRANGEBYSCORE', 'ZCOUNT',
];

const CYPHER_WORDS = [
    'MATCH', 'OPTIONAL MATCH', 'WHERE', 'RETURN', 'DISTINCT', 'ORDER BY', 'DESC', 'ASC', 'SKIP', 'LIMIT', 'WITH', 'CREATE',
    'MERGE', 'SET', 'REMOVE', 'DELETE', 'DETACH DELETE', 'UNWIND', 'AS', 'AND', 'OR', 'NOT', 'IN', 'CONTAINS', 'STARTS WITH',
    'ENDS WITH', 'IS NULL', 'IS NOT NULL', 'count(', 'sum(', 'avg(', 'min(', 'max(', 'collect(',
];

/**
 * Keep the entries that start with the prefix (case-insensitive), without repeats, at most LIMIT.
 *
 * @param {Array<{label: string, kind: string}>} entries Candidates in order of preference
 * @param {string} prefix Typed so far
 * @returns {Array<{label: string, kind: string}>}
 */
const filterEntries = (entries, prefix) => {
    const low = prefix.toLowerCase();
    const seen = new Set();
    const out = [];
    for (const e of entries) {
        const key = e.label.toLowerCase();
        if (!seen.has(key) && key.startsWith(low) && key !== low) {
            seen.add(key);
            out.push(e);
        }
    }
    return out.slice(0, LIMIT);
};

const tag = (labels, kind) => labels.map((label) => ({label, kind}));

/**
 * Names of the collection the statement being typed refers to, or all of them.
 *
 * @param {Array<{name: string, fields: Array<string>}>} summary Collections of the database
 * @param {string} before Text before the cursor
 * @returns {Array<string>} Field names
 */
const mongoFields = (summary, before) => {
    const used = [...before.matchAll(/\bdb\.(\w+)\./g)].pop();
    const chosen = used ? summary.filter((c) => c.name === used[1]) : [];
    return (chosen.length ? chosen : summary).flatMap((c) => c.fields);
};

const mongoComplete = (summary, before) => {
    let m = before.match(/\bdb\.(\w*)$/);
    if (m) {
        return {prefix: m[1], trigger: true,
            entries: [...tag(summary.map((c) => c.name), 'coll'), ...tag(MONGO_DB_METHODS, 'method')]};
    }
    m = before.match(/\bdb\.\w+\.(\w*)$/);
    if (m) {
        return {prefix: m[1], trigger: true, entries: tag(MONGO_METHODS, 'method')};
    }
    m = before.match(/\)\s*\.(\w*)$/);
    if (m) {
        return {prefix: m[1], trigger: true, entries: tag(MONGO_CURSOR, 'method')};
    }
    m = before.match(/\$\w*$/);
    if (m) {
        return {prefix: m[0], trigger: true, entries: tag(MONGO_OPERATORS, 'op')};
    }
    m = before.match(/[A-Za-z_][\w.]*$/);
    return {prefix: m ? m[0] : '', trigger: false, entries: tag(mongoFields(summary, before), 'field')};
};

const kvComplete = (summary, before) => {
    const line = before.slice(before.lastIndexOf('\n') + 1);
    const m = line.match(/^\s*(\S*)$/);
    if (m) {
        return {prefix: m[1], trigger: false, entries: tag(REDIS_COMMANDS, 'cmd')};
    }
    const word = line.match(/\S*$/)[0];
    return {prefix: word, trigger: false, entries: tag(summary.map((k) => k.key), 'key')};
};

const graphComplete = (summary, before) => {
    const m = before.match(/:(\w*)$/);
    if (m) {
        // Inside round brackets a node label is expected, inside square brackets a relationship type.
        const inRel = before.lastIndexOf('[') > before.lastIndexOf(']') && before.lastIndexOf('[') > before.lastIndexOf('(');
        const kinds = inRel ? ['type'] : ['label'];
        return {prefix: m[1], trigger: true, entries: summary.filter((s) => kinds.includes(s.kind)).map((s) => ({
            label: s.name, kind: s.kind}))};
    }
    const w = before.match(/[A-Za-z_]\w*$/);
    return {prefix: w ? w[0] : '', trigger: false, entries: tag(CYPHER_WORDS, 'kw')};
};

/**
 * Completion items at the cursor of a NoSQL editor.
 *
 * @param {string} model "document", "kv" or "graph"
 * @param {Object} summary What the schema tree shows: collections with fields (document), keys (kv),
 *                         or {name, kind: label|type} entries (graph)
 * @param {string} text Editor content
 * @param {number} pos Cursor index
 * @returns {{start: number, trigger: boolean, items: Array<{label: string, kind: string}>}}
 *          start: index where the typed prefix begins; trigger: true when a context (db., :, $) asks for the list
 *          without a minimum prefix length
 */
export const nosqlComplete = (model, summary, text, pos) => {
    const before = text.slice(0, pos);
    const handlers = {document: mongoComplete, kv: kvComplete, graph: graphComplete};
    const found = (handlers[model] ?? mongoComplete)(summary ?? [], before);
    return {
        start: pos - found.prefix.length,
        trigger: found.trigger,
        items: filterEntries(found.entries, found.prefix),
    };
};

/**
 * The summary in the shape nosqlComplete expects, from the engine of the database.
 *
 * @param {string} model "document", "kv" or "graph"
 * @param {Object} db Result of createNosql
 * @returns {Array<Object>}
 */
export const completionSummary = (model, db) => {
    if (model !== 'graph') {
        return db.summary();
    }
    const d = db.impl.describe();
    return [...d.labels.map((l) => ({name: l.name, kind: 'label'})), ...d.types.map((t) => ({name: t.name, kind: 'type'}))];
};
