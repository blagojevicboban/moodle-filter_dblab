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
 * The graph database (property graph, a subset of Cypher): MATCH with patterns and variable length paths, WHERE,
 * CREATE, MERGE, SET, REMOVE, DELETE, WITH, UNWIND, RETURN with DISTINCT, ORDER BY, SKIP, LIMIT and aggregation.
 *
 * @module     filter_dblab/engine/nosql/graph_engine-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NosqlError} from './mongo_parse-lazy';
import {tokenize, Parser} from './cypher_parse-lazy';

const MAX_ROWS = 20000;
const AGGREGATES = ['count', 'sum', 'avg', 'min', 'max', 'collect'];

const fail = (msg) => new NosqlError(msg);

/**
 * Split the text into statements at ";" and parse each.
 *
 * @param {string} text The text of the student
 * @returns {Array<{clauses: Array, tokens: Array}>}
 */
export const parseCypher = (text) => {
    const tokens = tokenize(text);
    const out = [];
    let cur = [];
    const flush = () => {
        if (cur.length) {
            out.push({clauses: new Parser(cur).parseQuery(), tokens: cur});
            cur = [];
        }
    };
    for (const t of tokens) {
        if (t.t === 'p' && t.v === ';') {
            flush();
        } else {
            cur.push(t);
        }
    }
    flush();
    return out;
};

const isNode = (v) => v !== null && typeof v === 'object' && v.kind === 'node';
const isRel = (v) => v !== null && typeof v === 'object' && v.kind === 'rel';
const isPath = (v) => v !== null && typeof v === 'object' && v.kind === 'path';

/**
 * A value as Cypher prints it: nodes as (:Label {k: v}), relationships as [:TYPE {k: v}], strings in double quotes.
 *
 * @param {*} v A value of a cell
 * @returns {string}
 */
export const formatCell = (v) => {
    if (v === null || v === undefined) {
        return 'null';
    }
    if (isNode(v)) {
        const labels = v.labels.map((l) => `:${l}`).join('');
        const props = Object.keys(v.props).length ? ` ${formatCell(v.props)}` : '';
        return `(${labels}${props})`;
    }
    if (isRel(v)) {
        const props = Object.keys(v.props).length ? ` ${formatCell(v.props)}` : '';
        return `[:${v.type}${props}]`;
    }
    if (isPath(v)) {
        return v.nodes.map((n, i) => (i < v.rels.length ? `${formatCell(n)}-${formatCell(v.rels[i])}-` : formatCell(n))).join('');
    }
    if (typeof v === 'string') {
        return `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    }
    if (Array.isArray(v)) {
        return `[${v.map(formatCell).join(', ')}]`;
    }
    if (typeof v === 'object') {
        return `{${Object.keys(v).map((k) => `${k}: ${formatCell(v[k])}`).join(', ')}}`;
    }
    return String(v);
};

const sameValue = (a, b) => {
    if (isNode(a) || isNode(b) || isRel(a) || isRel(b)) {
        return a !== null && b !== null && a?.kind === b?.kind && a.id === b.id;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
    }
    return a === b;
};

const sign = (a, b) => (a < b ? -1 : Number(a > b));

const ordering = (a, b) => {
    if (a === null || a === undefined) {
        return b === null || b === undefined ? 0 : 1;
    }
    if (b === null || b === undefined) {
        return -1;
    }
    if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
    }
    if (typeof a === 'string' && typeof b === 'string') {
        return sign(a, b);
    }
    return sign(formatCell(a), formatCell(b));
};

const truth = (v) => (v === null || v === undefined ? null : Boolean(v));

const hasAggregate = (e) => {
    if (!e || typeof e !== 'object') {
        return false;
    }
    if (e.t === 'fn' && AGGREGATES.includes(e.n)) {
        return true;
    }
    return Object.values(e).some((v) => (Array.isArray(v) ? v.some(hasAggregate) : hasAggregate(v)));
};

const numberOrNull = (v, name) => {
    if (v === null || v === undefined) {
        return null;
    }
    if (typeof v !== 'number') {
        throw fail(`TypeError: ${name}() needs a number, not ${formatCell(v)}`);
    }
    return v;
};

const str = (v, name) => {
    if (v === null || v === undefined) {
        return null;
    }
    if (typeof v !== 'string') {
        throw fail(`TypeError: ${name}() needs a string, not ${formatCell(v)}`);
    }
    return v;
};

const mathFn = (name, fn) => (a) => (numberOrNull(a[0], name) === null ? null : fn(a[0]));

const pathOrLen = (v) => {
    if (v === null) {
        return null;
    }
    return isPath(v) ? v.rels.length : v.length;
};

const SCALARS = {
    id: (a) => (isNode(a[0]) || isRel(a[0]) ? a[0].id : null),
    labels: (a) => (isNode(a[0]) ? [...a[0].labels] : null),
    type: (a) => (isRel(a[0]) ? a[0].type : null),
    size: (a) => pathOrLen(a[0]),
    length: (a) => pathOrLen(a[0]),
    nodes: (a) => (isPath(a[0]) ? [...a[0].nodes] : null),
    relationships: (a) => (isPath(a[0]) ? [...a[0].rels] : null),
    tolower: (a) => str(a[0], 'toLower')?.toLowerCase() ?? null,
    toupper: (a) => str(a[0], 'toUpper')?.toUpperCase() ?? null,
    trim: (a) => str(a[0], 'trim')?.trim() ?? null,
    tostring: (a) => (a[0] === null || typeof a[0] === 'string' ? a[0] : formatCell(a[0])),
    tointeger: (a) => (a[0] === null ? null : Math.trunc(Number(a[0]))),
    tofloat: (a) => (a[0] === null ? null : Number(a[0])),
    coalesce: (a) => a.find((v) => v !== null && v !== undefined) ?? null,
    keys: (a) => (isNode(a[0]) || isRel(a[0]) ? Object.keys(a[0].props) : null),
    properties: (a) => (isNode(a[0]) || isRel(a[0]) ? {...a[0].props} : null),
    head: (a) => a[0]?.[0] ?? null,
    last: (a) => a[0]?.[a[0].length - 1] ?? null,
    tail: (a) => a[0]?.slice(1) ?? null,
    reverse: (a) => (Array.isArray(a[0]) ? [...a[0]].reverse() : str(a[0], 'reverse')?.split('').reverse().join('') ?? null),
    range: (a) => {
        const out = [];
        const step = a[2] ?? 1;
        for (let v = a[0]; step > 0 ? v <= a[1] : v >= a[1]; v += step) {
            out.push(v);
        }
        return out;
    },
    abs: mathFn('abs', Math.abs),
    ceil: mathFn('ceil', Math.ceil),
    floor: mathFn('floor', Math.floor),
    round: mathFn('round', Math.round),
    sqrt: mathFn('sqrt', Math.sqrt),
    substring: (a) => str(a[0], 'substring')?.substr(a[1], a[2]) ?? null,
    replace: (a) => str(a[0], 'replace')?.split(a[1]).join(a[2]) ?? null,
    split: (a) => str(a[0], 'split')?.split(a[1]) ?? null,
    exists: (a) => a[0] !== null && a[0] !== undefined,
};

const listOf = (v) => (Array.isArray(v) ? v : [v]);

const plusOf = (l, r) => {
    if (Array.isArray(l) || Array.isArray(r)) {
        return [...listOf(l), ...listOf(r)];
    }
    return typeof l === 'string' || typeof r === 'string' ? String(l) + String(r) : undefined;
};

const arith = (op, l, r) => {
    if (l === null || r === null || l === undefined || r === undefined) {
        return null;
    }
    const joined = op === '+' ? plusOf(l, r) : undefined;
    if (joined !== undefined) {
        return joined;
    }
    if (typeof l !== 'number' || typeof r !== 'number') {
        throw fail(`TypeError: cannot apply ${op} to ${formatCell(l)} and ${formatCell(r)}`);
    }
    switch (op) {
        case '+':
            return l + r;
        case '-':
            return l - r;
        case '*':
            return l * r;
        case '/':
            if (r === 0 && Number.isInteger(l)) {
                throw fail('ArithmeticError: / by zero');
            }
            return Number.isInteger(l) && Number.isInteger(r) ? Math.trunc(l / r) : l / r;
        default:
            return l % r;
    }
};

const compareOp = (op, l, r) => {
    if (l === null || r === null || l === undefined || r === undefined) {
        return null;
    }
    if (op === '=') {
        return sameValue(l, r);
    }
    if (op === '<>') {
        return !sameValue(l, r);
    }
    if (typeof l !== typeof r) {
        return null;
    }
    const c = ordering(l, r);
    return {'<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0}[op];
};

const aggregateOf = (e, group, ev) => {
    if (!group) {
        throw fail(`SyntaxError: Invalid use of the aggregating function ${e.n}(...) in this context`);
    }
    if (e.n === 'count' && e.star) {
        return group.length;
    }
    let vals = group.map((row) => ev(e.args[0], row, null)).filter((v) => v !== null && v !== undefined);
    if (e.distinct) {
        vals = vals.filter((v, i) => vals.findIndex((w) => sameValue(v, w)) === i);
    }
    switch (e.n) {
        case 'count':
            return vals.length;
        case 'collect':
            return vals;
        case 'sum':
            return vals.reduce((s, v) => s + numberOrNull(v, 'sum'), 0);
        case 'avg':
            return vals.length ? vals.reduce((s, v) => s + numberOrNull(v, 'avg'), 0) / vals.length : null;
        case 'min':
            return vals.length ? vals.reduce((a, b) => (ordering(b, a) < 0 ? b : a)) : null;
        default:
            return vals.length ? vals.reduce((a, b) => (ordering(b, a) > 0 ? b : a)) : null;
    }
};

const logicOf = (op, a, b) => {
    const unknown = a === null || b === null;
    if (op === 'AND') {
        if (a === false || b === false) {
            return false;
        }
        return unknown ? null : true;
    }
    if (op === 'OR') {
        if (a === true || b === true) {
            return true;
        }
        return unknown ? null : false;
    }
    return unknown ? null : a !== b;
};

const textOp = (op, l, r) => {
    if (l === null || r === null) {
        return null;
    }
    const a = String(l);
    const b = String(r);
    const tests = {STARTS: () => a.startsWith(b), ENDS: () => a.endsWith(b), CONTAINS: () => a.includes(b),
        '=~': () => new RegExp(`^(?:${b})$`).test(a)};
    return tests[op]();
};

const binaryOf = (op, l, r) => {
    if (op === 'IN') {
        if (r === null || l === undefined) {
            return null;
        }
        if (!Array.isArray(r)) {
            throw fail('TypeError: IN needs a list on the right');
        }
        return r.some((x) => sameValue(x, l));
    }
    if (['STARTS', 'ENDS', 'CONTAINS', '=~'].includes(op)) {
        return textOp(op, l, r);
    }
    if (['=', '<>', '<', '>', '<=', '>='].includes(op)) {
        return compareOp(op, l, r);
    }
    return arith(op, l, r);
};

/** A property graph in memory. */
export class GraphDatabase {
    constructor() {
        this.reset();
    }

    reset() {
        this.nodes = new Map();
        this.rels = new Map();
        this.nodeSeq = 0;
        this.relSeq = 0;
    }

    /**
     * What a picture of the graph needs.
     *
     * @returns {{nodes: Array<Object>, rels: Array<Object>}}
     */
    snapshot() {
        return {nodes: [...this.nodes.values()], rels: [...this.rels.values()]};
    }

    /**
     * Labels with the number of nodes and the types of relationships with their number, for the schema tree.
     *
     * @returns {{labels: Array<{name: string, count: number}>, types: Array<{name: string, count: number}>}}
     */
    describe() {
        const count = (items) => {
            const map = new Map();
            for (const name of items) {
                map.set(name, (map.get(name) ?? 0) + 1);
            }
            return [...map.entries()].sort().map(([name, n]) => ({name, count: n}));
        };
        return {
            labels: count([...this.nodes.values()].flatMap((n) => n.labels)),
            types: count([...this.rels.values()].map((r) => r.type)),
        };
    }

    /**
     * Run the statements of a text. Stops at the first error.
     *
     * @param {string} text The statements
     * @returns {Array<{src: string, kind: string, columns?: string[], rows?: Array, stats?: Object, message?: string}>}
     */
    run(text) {
        let statements;
        try {
            statements = parseCypher(text);
        } catch (e) {
            if (e instanceof NosqlError) {
                return [{src: '', kind: 'error', message: e.message}];
            }
            throw e;
        }
        const results = [];
        for (const st of statements) {
            const src = st.tokens.map((t) => (t.t === 'str' ? `"${t.v}"` : String(t.v))).join(' ');
            try {
                results.push({src, ...this.exec(st.clauses)});
            } catch (e) {
                if (!(e instanceof NosqlError)) {
                    throw e;
                }
                results.push({src, kind: 'error', message: e.message});
                break;
            }
        }
        return results;
    }

    exec(clauses) {
        const stats = {nodesCreated: 0, relsCreated: 0, nodesDeleted: 0, relsDeleted: 0, propsSet: 0, labelsAdded: 0};
        let rows = [{}];
        let columns = null;
        for (const c of clauses) {
            if (rows.length > MAX_ROWS) {
                throw fail(`MemoryError: more than ${MAX_ROWS} rows; narrow the query down`);
            }
            switch (c.kind) {
                case 'MATCH':
                    rows = this.doMatch(c, rows);
                    break;
                case 'CREATE':
                    rows = rows.map((row) => this.doCreate(c.patterns, {...row}, stats));
                    break;
                case 'MERGE':
                    rows = rows.flatMap((row) => {
                        const found = [...this.matchPattern(c.pattern, row)];
                        return found.length ? found : [this.doCreate([c.pattern], {...row}, stats)];
                    });
                    break;
                case 'SET':
                    rows.forEach((row) => this.doSet(c.items, row, stats));
                    break;
                case 'REMOVE':
                    rows.forEach((row) => this.doRemove(c.items, row, stats));
                    break;
                case 'DELETE':
                    this.doDelete(c, rows, stats);
                    break;
                case 'UNWIND':
                    rows = rows.flatMap((row) => {
                        const list = this.ev(c.e, row, null);
                        if (list === null) {
                            return [];
                        }
                        if (!Array.isArray(list)) {
                            throw fail('TypeError: UNWIND needs a list');
                        }
                        return list.map((v) => ({...row, [c.as]: v}));
                    });
                    break;
                default: {
                    const projected = this.project(c, rows);
                    rows = projected.rows;
                    columns = projected.columns;
                }
            }
        }
        if (clauses[clauses.length - 1].kind === 'RETURN') {
            return {kind: 'table', columns, rows: rows.map((r) => columns.map((k) => r[k] ?? null)), stats};
        }
        return {kind: 'summary', stats};
    }

    ev(e, row, group) {
        switch (e.t) {
            case 'lit':
                return e.v;
            case 'var':
                if (!(e.n in row)) {
                    throw fail(`SyntaxError: Variable \`${e.n}\` not defined`);
                }
                return row[e.n];
            case 'prop':
            case 'idx':
                return this.evAccess(e, row, group);
            case 'list':
                return e.items.map((x) => this.ev(x, row, group));
            case 'map':
                return Object.fromEntries(e.entries.map(([k, x]) => [k, this.ev(x, row, group)]));
            case 'neg':
            case 'not':
            case 'isnull':
                return this.evUnary(e, row, group);
            case 'case':
                return this.evCase(e, row, group);
            case 'fn':
                return this.evFn(e, row, group);
            default:
                return this.evBin(e, row, group);
        }
    }

    evAccess(e, row, group) {
        const base = this.ev(e.e, row, group);
        if (e.t === 'idx') {
            const i = this.ev(e.i, row, group);
            if (base === null || i === null) {
                return null;
            }
            return Array.isArray(base) ? (base[i < 0 ? base.length + i : i] ?? null) : (base[i] ?? null);
        }
        if (base === null || base === undefined) {
            return null;
        }
        if (isNode(base) || isRel(base)) {
            return base.props[e.k] ?? null;
        }
        if (typeof base === 'object' && !Array.isArray(base)) {
            return base[e.k] ?? null;
        }
        throw fail(`TypeError: cannot read the property ${e.k} of ${formatCell(base)}`);
    }

    evUnary(e, row, group) {
        const v = this.ev(e.e, row, group);
        if (e.t === 'isnull') {
            return (v === null || v === undefined) !== e.neg;
        }
        if (e.t === 'neg') {
            return v === null ? null : -numberOrNull(v, 'unary minus');
        }
        const t = truth(v);
        return t === null ? null : !t;
    }

    evCase(e, row, group) {
        const subject = e.subject ? this.ev(e.subject, row, group) : undefined;
        for (const w of e.whens) {
            const c = this.ev(w.cond, row, group);
            if (e.subject ? sameValue(subject, c) : truth(c) === true) {
                return this.ev(w.then, row, group);
            }
        }
        return this.ev(e.other, row, group);
    }

    evFn(e, row, group) {
        if (AGGREGATES.includes(e.n)) {
            return aggregateOf(e, group, (x, r, g) => this.ev(x, r, g));
        }
        const fn = SCALARS[e.n];
        if (!fn) {
            throw fail(`SyntaxError: Unknown function '${e.n}'`);
        }
        return fn(e.args.map((x) => this.ev(x, row, group)));
    }

    evBin(e, row, group) {
        const l = this.ev(e.l, row, group);
        if (e.op === 'AND' || e.op === 'OR' || e.op === 'XOR') {
            return logicOf(e.op, truth(l), truth(this.ev(e.r, row, group)));
        }
        return binaryOf(e.op, l, this.ev(e.r, row, group));
    }

    nodeOk(n, spec, row) {
        if (!spec.labels.every((l) => n.labels.includes(l))) {
            return false;
        }
        if (spec.props) {
            const want = this.ev(spec.props, row, null);
            return Object.keys(want).every((k) => sameValue(n.props[k] ?? null, want[k]));
        }
        return true;
    }

    relOk(r, spec, row) {
        if (spec.types.length && !spec.types.includes(r.type)) {
            return false;
        }
        if (spec.props) {
            const want = this.ev(spec.props, row, null);
            return Object.keys(want).every((k) => sameValue(r.props[k] ?? null, want[k]));
        }
        return true;
    }

    * hops(node, spec, used) {
        for (const r of this.rels.values()) {
            if (used.has(r.id)) {
                continue;
            }
            if ((spec.dir !== 'in' && r.from === node.id) || (spec.dir !== 'out' && r.to === node.id)) {
                yield [r, this.nodes.get(r.from === node.id ? r.to : r.from)];
            }
        }
    }

    * paths(node, spec, row, used, depth, trail) {
        if (depth >= spec.min) {
            yield [trail, node];
        }
        if (depth >= spec.max) {
            return;
        }
        for (const [r, other] of this.hops(node, spec, used)) {
            if (this.relOk(r, spec, row)) {
                used.add(r.id);
                yield * this.paths(other, spec, row, used, depth + 1, [...trail, r]);
                used.delete(r.id);
            }
        }
    }

    * single(node, spec, row, used) {
        for (const [r, other] of this.hops(node, spec, used)) {
            if (this.relOk(r, spec, row)) {
                yield [[r], other];
            }
        }
    }

    * bfsShortest(start, endSpec, spec, row, all) {
        const queue = [{node: start, nodes: [start], rels: [], seen: new Set([start.id])}];
        const minLenByEnd = new Map();
        while (queue.length) {
            const cur = queue.shift();
            const depth = cur.rels.length;
            if (depth >= spec.min) {
                const clash = endSpec.alias && endSpec.alias in row && row[endSpec.alias]?.id !== cur.node.id;
                if (!clash && this.nodeOk(cur.node, endSpec, row)) {
                    const best = minLenByEnd.get(cur.node.id);
                    if (best === undefined || (all && depth === best)) {
                        minLenByEnd.set(cur.node.id, depth);
                        yield {end: cur.node, nodes: cur.nodes, rels: cur.rels};
                    }
                }
            }
            if (depth >= spec.max) {
                continue;
            }
            const usedRels = new Set(cur.rels.map((r) => r.id));
            for (const [r, other] of this.hops(cur.node, spec, usedRels)) {
                if (cur.seen.has(other.id) || !this.relOk(r, spec, row)) {
                    continue;
                }
                const nextSeen = new Set(cur.seen);
                nextSeen.add(other.id);
                queue.push({node: other, nodes: [...cur.nodes, other], rels: [...cur.rels, r], seen: nextSeen});
            }
        }
    }

    * matchShortest(pattern, row) {
        const [first, endSpec] = pattern.nodes;
        const spec = pattern.rels[0];
        const starts = first.alias && first.alias in row ? [row[first.alias]] : [...this.nodes.values()];
        for (const start of starts) {
            if (!start || !this.nodeOk(start, first, row)) {
                continue;
            }
            const bound = first.alias ? {...row, [first.alias]: start} : {...row};
            for (const hit of this.bfsShortest(start, endSpec, spec, bound, pattern.shortest === 'all')) {
                const next = {...bound};
                if (endSpec.alias) {
                    next[endSpec.alias] = hit.end;
                }
                if (spec.alias) {
                    next[spec.alias] = spec.varLength ? hit.rels : hit.rels[0];
                }
                if (pattern.pathAlias) {
                    next[pattern.pathAlias] = {kind: 'path', nodes: hit.nodes, rels: hit.rels};
                }
                yield next;
            }
        }
    }

    * matchPattern(pattern, row) {
        if (pattern.shortest) {
            yield * this.matchShortest(pattern, row);
            return;
        }
        const first = pattern.nodes[0];
        const starts = first.alias && first.alias in row ? [row[first.alias]] : [...this.nodes.values()];
        for (const start of starts) {
            if (start && this.nodeOk(start, first, row)) {
                const bound = first.alias ? {...row, [first.alias]: start} : {...row};
                yield * this.extend(pattern, 0, start, bound, new Set(), [start], []);
            }
        }
    }

    * extend(pattern, idx, node, row, used, pathNodes = [], pathRels = []) {
        if (idx === pattern.rels.length) {
            if (pattern.pathAlias) {
                yield {...row, [pattern.pathAlias]: {kind: 'path', nodes: pathNodes, rels: pathRels}};
            } else {
                yield row;
            }
            return;
        }
        const spec = pattern.rels[idx];
        const target = pattern.nodes[idx + 1];
        const walk = spec.varLength ? this.paths(node, spec, row, used, 0, []) : this.single(node, spec, row, used);
        for (const [trail, other] of walk) {
            const clash = target.alias && target.alias in row && row[target.alias]?.id !== other.id;
            if (clash || !this.nodeOk(other, target, row)) {
                continue;
            }
            const next = {...row};
            if (target.alias) {
                next[target.alias] = other;
            }
            if (spec.alias) {
                next[spec.alias] = spec.varLength ? trail : trail[0];
            }
            const nextNodes = [...pathNodes];
            let cur = node;
            for (const r of trail) {
                cur = this.nodes.get(r.from === cur.id ? r.to : r.from);
                nextNodes.push(cur);
            }
            trail.forEach((r) => used.add(r.id));
            yield * this.extend(pattern, idx + 1, other, next, used, nextNodes, [...pathRels, ...trail]);
            trail.forEach((r) => used.delete(r.id));
        }
    }

    doMatch(c, rows) {
        const out = [];
        for (const row of rows) {
            let current = [row];
            for (const p of c.patterns) {
                current = current.flatMap((r) => [...this.matchPattern(p, r)]);
            }
            if (c.where) {
                current = current.filter((r) => truth(this.ev(c.where, r, null)) === true);
            }
            if (!current.length && c.optional) {
                const blank = {...row};
                for (const p of c.patterns) {
                    [...p.nodes, ...p.rels].forEach((s) => {
                        if (s.alias && !(s.alias in blank)) {
                            blank[s.alias] = null;
                        }
                    });
                }
                current = [blank];
            }
            out.push(...current);
            if (out.length > MAX_ROWS) {
                throw fail(`MemoryError: more than ${MAX_ROWS} rows; narrow the query down`);
            }
        }
        return out;
    }

    propsOf(spec, row) {
        const given = spec.props ? this.ev(spec.props, row, null) : {};
        const props = {};
        for (const k of Object.keys(given)) {
            if (given[k] !== null) {
                props[k] = given[k];
            }
        }
        return props;
    }

    makeNode(spec, row, stats) {
        const node = {kind: 'node', id: this.nodeSeq++, labels: [...spec.labels], props: this.propsOf(spec, row)};
        this.nodes.set(node.id, node);
        stats.nodesCreated++;
        return node;
    }

    doCreate(patterns, row, stats) {
        for (const p of patterns) {
            const made = p.nodes.map((spec) => {
                if (spec.alias && row[spec.alias]) {
                    return row[spec.alias];
                }
                const node = this.makeNode(spec, row, stats);
                if (spec.alias) {
                    row[spec.alias] = node;
                }
                return node;
            });
            p.rels.forEach((spec, i) => {
                if (spec.types.length !== 1 || spec.dir === 'both' || spec.varLength) {
                    throw fail('SyntaxError: CREATE needs a directed relationship with exactly one type, like -[:TYPE]->');
                }
                const [a, b] = spec.dir === 'out' ? [made[i], made[i + 1]] : [made[i + 1], made[i]];
                const rel = {kind: 'rel', id: this.relSeq++, type: spec.types[0], from: a.id, to: b.id,
                    props: this.propsOf(spec, row)};
                this.rels.set(rel.id, rel);
                stats.relsCreated++;
                if (spec.alias) {
                    row[spec.alias] = rel;
                }
            });
        }
        return row;
    }

    target(name, row) {
        if (!(name in row)) {
            throw fail(`SyntaxError: Variable \`${name}\` not defined`);
        }
        return row[name];
    }

    doSet(items, row, stats) {
        for (const item of items) {
            const t = this.target(item.alias, row);
            if (t === null) {
                continue;
            }
            if (item.kind === 'label') {
                if (!isNode(t)) {
                    throw fail('TypeError: only a node has labels');
                }
                if (!t.labels.includes(item.label)) {
                    t.labels.push(item.label);
                    stats.labelsAdded++;
                }
            } else if (item.kind === 'merge') {
                const map = this.ev(item.e, row, null);
                Object.keys(map).forEach((k) => this.setProp(t, k, map[k], stats));
            } else {
                this.setProp(t, item.key, this.ev(item.e, row, null), stats);
            }
        }
    }

    setProp(t, key, value, stats) {
        if (!isNode(t) && !isRel(t)) {
            throw fail('TypeError: only a node or a relationship has properties');
        }
        if (value === null) {
            delete t.props[key];
        } else {
            t.props[key] = value;
        }
        stats.propsSet++;
    }

    doRemove(items, row, stats) {
        for (const item of items) {
            const t = this.target(item.alias, row);
            if (t === null) {
                continue;
            }
            if (item.kind === 'label') {
                t.labels = t.labels.filter((l) => l !== item.label);
            } else {
                this.setProp(t, item.key, null, stats);
            }
        }
    }

    doDelete(c, rows, stats) {
        const targets = rows.flatMap((row) => c.exprs.map((e) => this.ev(e, row, null))).filter((v) => v !== null);
        for (const t of targets.filter(isRel)) {
            if (this.rels.delete(t.id)) {
                stats.relsDeleted++;
            }
        }
        for (const t of targets.filter(isNode)) {
            if (!this.nodes.has(t.id)) {
                continue;
            }
            const attached = [...this.rels.values()].filter((r) => r.from === t.id || r.to === t.id);
            if (attached.length && !c.detach) {
                throw fail('ConstraintError: Cannot delete the node, because it still has relationships. ' +
                    'To delete it with its relationships, use DETACH DELETE.');
            }
            attached.forEach((r) => {
                this.rels.delete(r.id);
                stats.relsDeleted++;
            });
            this.nodes.delete(t.id);
            stats.nodesDeleted++;
        }
    }

    groupRows(items, rows) {
        const keyed = items.map((it) => !hasAggregate(it.e));
        const groups = [];
        for (const row of rows) {
            const keyVals = items.map((it, i) => (keyed[i] ? this.ev(it.e, row, null) : null));
            const key = keyVals.map(formatCell).join('\u0001');
            let g = groups.find((x) => x.key === key);
            if (!g) {
                g = {key, keyVals, rows: []};
                groups.push(g);
            }
            g.rows.push(row);
        }
        if (!groups.length && keyed.every((k) => !k)) {
            groups.push({key: '', keyVals: items.map(() => null), rows: []});
        }
        return {keyed, groups};
    }

    project(c, rows) {
        const items = [];
        if (c.star) {
            new Set(rows.flatMap((r) => Object.keys(r))).forEach((n) => items.push({e: {t: 'var', n}, alias: n, text: n}));
        }
        items.push(...c.items);
        const names = items.map((it) => it.alias ?? it.text);
        let out;
        if (items.some((it) => hasAggregate(it.e))) {
            const {keyed, groups} = this.groupRows(items, rows);
            out = groups.map((g) => {
                const rec = {};
                items.forEach((it, i) => {
                    rec[names[i]] = keyed[i] ? g.keyVals[i] : this.ev(it.e, g.rows[0] ?? {}, g.rows);
                });
                return {rec, base: g.rows[0] ?? {}, group: g.rows};
            });
        } else {
            out = rows.map((row) => {
                const rec = {};
                items.forEach((it, i) => {
                    rec[names[i]] = this.ev(it.e, row, null);
                });
                return {rec, base: row, group: null};
            });
        }
        if (c.distinct) {
            const seen = new Set();
            out = out.filter(({rec}) => {
                const key = names.map((n) => formatCell(rec[n])).join('\u0001');
                return seen.has(key) ? false : seen.add(key);
            });
        }
        if (c.order.length) {
            out = this.sortRows(out, c.order);
        }
        const skip = c.skip ? this.ev(c.skip, {}, null) : 0;
        const limit = c.limit ? this.ev(c.limit, {}, null) : undefined;
        let result = out.slice(skip, limit === undefined ? undefined : skip + limit).map((o) => o.rec);
        if (c.kind === 'WITH' && c.where) {
            result = result.filter((r) => truth(this.ev(c.where, r, null)) === true);
        }
        return {columns: names, rows: result};
    }

    sortRows(out, order) {
        const keys = out.map((o) => order.map((spec) => this.ev(spec.e, {...o.base, ...o.rec}, o.group)));
        const idx = out.map((_, i) => i);
        idx.sort((a, b) => {
            for (let i = 0; i < order.length; i++) {
                const d = ordering(keys[a][i], keys[b][i]);
                if (d !== 0) {
                    return order[i].desc ? -d : d;
                }
            }
            return a - b;
        });
        return idx.map((i) => out[i]);
    }
}
