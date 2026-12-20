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
 * Expressions of the aggregation framework ($add, $concat, $cond, $map, ...) over one document.
 *
 * @module     filter_dblab/engine/nosql/mongo_expr-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {isDoc, compare, equals, typeName, format, clone} from './values-lazy';
import {NosqlError} from './mongo_parse-lazy';
import {fieldValue} from './mongo_path-lazy';

/**
 * @param {*} v Any value
 * @returns {boolean} Truth in the sense of MongoDB: false, 0, null and a missing value are false
 */
export const truthy = (v) => !(v === false || v === 0 || v === null || v === undefined);

const nullish = (v) => v === null || v === undefined;

const num = (v, op) => {
    if (typeof v !== 'number') {
        throw new NosqlError(`PlanExecutor error: $${op} only supports numeric types, not ${typeName(v)}`);
    }
    return v;
};

const toDate = (v) => {
    if (v instanceof Date) {
        return v;
    }
    const d = new Date(v);
    if (isNaN(d.getTime())) {
        throw new NosqlError('PlanExecutor error: cannot convert the value to a date');
    }
    return d;
};

const pad = (n, w = 2) => String(n).padStart(w, '0');

const dateToString = (d, fmt) => fmt.replace(/%([YmdHMSLjwUb%])/g, (m, c) => {
    const map = {
        Y: pad(d.getUTCFullYear(), 4), m: pad(d.getUTCMonth() + 1), d: pad(d.getUTCDate()), H: pad(d.getUTCHours()),
        M: pad(d.getUTCMinutes()), S: pad(d.getUTCSeconds()), L: pad(d.getUTCMilliseconds(), 3),
        w: String(d.getUTCDay() + 1), '%': '%',
        j: pad(Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000), 3),
    };
    return map[c] ?? m;
});

const sumOf = (vals) => vals.filter((v) => typeof v === 'number').reduce((a, b) => a + b, 0);

const numbersOf = (arg) => (Array.isArray(arg) ? arg : [arg]).flatMap((v) => (Array.isArray(v) ? v : [v]))
    .filter((v) => typeof v === 'number');

const roundTo = (v, place, fn) => {
    const f = Math.pow(10, place);
    return fn(v * f) / f;
};

const bankers = (x) => {
    const r = Math.round(x);
    return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};

// Operators whose arguments are evaluated before the call: name -> function(args array).
const EAGER = {
    $add: (a) => {
        if (a.some(nullish)) {
            return null;
        }
        const date = a.find((v) => v instanceof Date);
        const total = a.reduce((s, v) => s + (v instanceof Date ? v.getTime() : num(v, 'add')), 0);
        return date ? new Date(total) : total;
    },
    $subtract: (a) => {
        if (nullish(a[0]) || nullish(a[1])) {
            return null;
        }
        if (a[0] instanceof Date) {
            return a[1] instanceof Date ? a[0] - a[1] : new Date(a[0].getTime() - num(a[1], 'subtract'));
        }
        return num(a[0], 'subtract') - num(a[1], 'subtract');
    },
    $multiply: (a) => (a.some(nullish) ? null : a.reduce((s, v) => s * num(v, 'multiply'), 1)),
    $divide: (a) => {
        if (nullish(a[0]) || nullish(a[1])) {
            return null;
        }
        if (num(a[1], 'divide') === 0) {
            throw new NosqlError("PlanExecutor error: can't $divide by zero");
        }
        return num(a[0], 'divide') / a[1];
    },
    $mod: (a) => (a.some(nullish) ? null : num(a[0], 'mod') % num(a[1], 'mod')),
    $abs: (a) => (nullish(a[0]) ? null : Math.abs(num(a[0], 'abs'))),
    $ceil: (a) => (nullish(a[0]) ? null : Math.ceil(num(a[0], 'ceil'))),
    $floor: (a) => (nullish(a[0]) ? null : Math.floor(num(a[0], 'floor'))),
    $sqrt: (a) => (nullish(a[0]) ? null : Math.sqrt(num(a[0], 'sqrt'))),
    $pow: (a) => (a.some(nullish) ? null : Math.pow(num(a[0], 'pow'), num(a[1], 'pow'))),
    $round: (a) => (nullish(a[0]) ? null : roundTo(num(a[0], 'round'), a[1] ?? 0, bankers)),
    $trunc: (a) => (nullish(a[0]) ? null : roundTo(num(a[0], 'trunc'), a[1] ?? 0, Math.trunc)),
    $concat: (a) => {
        if (a.some(nullish)) {
            return null;
        }
        if (a.some((v) => typeof v !== 'string')) {
            throw new NosqlError('PlanExecutor error: $concat only supports strings');
        }
        return a.join('');
    },
    $toUpper: (a) => (nullish(a[0]) ? '' : String(a[0]).toUpperCase()),
    $toLower: (a) => (nullish(a[0]) ? '' : String(a[0]).toLowerCase()),
    $substr: (a) => (nullish(a[0]) ? '' : String(a[0]).substr(a[1], a[2] < 0 ? undefined : a[2])),
    $strLenCP: (a) => String(a[0] ?? '').length,
    $trim: (a) => (nullish(a[0]?.input) ? null : String(a[0].input).trim()),
    $ltrim: (a) => (nullish(a[0]?.input) ? null : String(a[0].input).trimStart()),
    $rtrim: (a) => (nullish(a[0]?.input) ? null : String(a[0].input).trimEnd()),
    $split: (a) => (nullish(a[0]) ? null : String(a[0]).split(String(a[1]))),
    $replaceOne: (a) => (nullish(a[0]?.input) ? null : String(a[0].input).replace(String(a[0].find), () => a[0].replacement)),
    $replaceAll: (a) => (nullish(a[0]?.input) ? null : String(a[0].input).split(String(a[0].find)).join(a[0].replacement)),
    $toString: (a) => (nullish(a[0]) ? null : String(a[0] instanceof Date ? a[0].toISOString() : a[0])),
    $strcasecmp: (a) => Math.sign(compare(String(a[0]).toLowerCase(), String(a[1]).toLowerCase())),
    $indexOfCP: (a) => String(a[0]).indexOf(String(a[1])),
    $eq: (a) => equals(a[0], a[1]),
    $ne: (a) => !equals(a[0], a[1]),
    $gt: (a) => compare(a[0], a[1]) > 0,
    $gte: (a) => compare(a[0], a[1]) >= 0,
    $lt: (a) => compare(a[0], a[1]) < 0,
    $lte: (a) => compare(a[0], a[1]) <= 0,
    $cmp: (a) => Math.sign(compare(a[0], a[1])),
    $and: (a) => a.every(truthy),
    $or: (a) => a.some(truthy),
    $not: (a) => !truthy(a[0]),
    $size: (a) => {
        if (!Array.isArray(a[0])) {
            throw new NosqlError('PlanExecutor error: The argument to $size must be an array');
        }
        return a[0].length;
    },
    $arrayElemAt: (a) => {
        if (nullish(a[0])) {
            return null;
        }
        const i = a[1] < 0 ? a[0].length + a[1] : a[1];
        return a[0][i];
    },
    $first: (a) => (Array.isArray(a[0]) ? a[0][0] : a[0]),
    $last: (a) => (Array.isArray(a[0]) ? a[0][a[0].length - 1] : a[0]),
    $in: (a) => {
        if (!Array.isArray(a[1])) {
            throw new NosqlError('PlanExecutor error: $in requires an array as a second argument');
        }
        return a[1].some((v) => equals(v, a[0]));
    },
    $isArray: (a) => Array.isArray(a[0]),
    $concatArrays: (a) => (a.some(nullish) ? null : a.flat(1)),
    $slice: (a) => {
        if (a.length === 2) {
            return a[1] >= 0 ? a[0].slice(0, a[1]) : a[0].slice(a[1]);
        }
        return a[0].slice(a[1], a[1] + a[2]);
    },
    $reverseArray: (a) => (nullish(a[0]) ? null : [...a[0]].reverse()),
    $range: (a) => {
        const out = [];
        const step = a[2] ?? 1;
        for (let v = a[0]; step > 0 ? v < a[1] : v > a[1]; v += step) {
            out.push(v);
        }
        return out;
    },
    $indexOfArray: (a) => a[0].findIndex((v) => equals(v, a[1])),
    $setUnion: (a) => a.flat(1).filter((v, i, all) => all.findIndex((w) => equals(w, v)) === i),
    $setIntersection: (a) => a[0].filter((v, i) => a[0].findIndex((w) => equals(w, v)) === i &&
        a.slice(1).every((s) => s.some((w) => equals(w, v)))),
    $setDifference: (a) => a[0].filter((v) => !a[1].some((w) => equals(w, v))),
    $sum: (a) => sumOf(numbersOf(a)),
    $avg: (a) => {
        const n = numbersOf(a);
        return n.length ? sumOf(n) / n.length : null;
    },
    $min: (a) => {
        const n = numbersOf(a);
        return n.length ? Math.min(...n) : null;
    },
    $max: (a) => {
        const n = numbersOf(a);
        return n.length ? Math.max(...n) : null;
    },
    $mergeObjects: (a) => Object.assign({}, ...a.filter(isDoc)),
    $objectToArray: (a) => (nullish(a[0]) ? null : Object.keys(a[0]).map((k) => ({k, v: a[0][k]}))),
    $type: (a) => (a[0] === undefined ? 'missing' : typeName(a[0])),
    $isNumber: (a) => typeof a[0] === 'number',
    $toInt: (a) => (nullish(a[0]) ? null : Math.trunc(Number(a[0]))),
    $toLong: (a) => (nullish(a[0]) ? null : Math.trunc(Number(a[0]))),
    $toDouble: (a) => (nullish(a[0]) ? null : Number(a[0])),
    $toDecimal: (a) => (nullish(a[0]) ? null : Number(a[0])),
    $toBool: (a) => (nullish(a[0]) ? null : truthy(a[0])),
    $toDate: (a) => (nullish(a[0]) ? null : toDate(a[0])),
    $year: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCFullYear()),
    $month: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCMonth() + 1),
    $dayOfMonth: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCDate()),
    $dayOfWeek: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCDay() + 1),
    $dayOfYear: (a) => (nullish(a[0]) ? null : Number(dateToString(toDate(a[0]), '%j'))),
    $hour: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCHours()),
    $minute: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCMinutes()),
    $second: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCSeconds()),
    $millisecond: (a) => (nullish(a[0]) ? null : toDate(a[0]).getUTCMilliseconds()),
    $dateToString: (a) => (nullish(a[0]?.date) ? null : dateToString(toDate(a[0].date), a[0].format ?? '%Y-%m-%dT%H:%M:%S.%LZ')),
    $regexMatch: (a) => {
        if (nullish(a[0]?.input)) {
            return false;
        }
        const re = a[0].regex instanceof RegExp ? a[0].regex : new RegExp(a[0].regex, (a[0].options ?? '').replace(/[^imsu]/g, ''));
        return re.test(String(a[0].input));
    },
};

// Operators that choose what to evaluate: name -> function(arg, ctx, evaluate).
const LAZY = {
    $literal: (arg) => arg,
    $cond: (arg, ctx, ev) => {
        const [test, yes, no] = Array.isArray(arg) ? arg : [arg.if, arg.then, arg.else];
        return truthy(ev(test, ctx)) ? ev(yes, ctx) : ev(no, ctx);
    },
    $ifNull: (arg, ctx, ev) => {
        for (const x of arg) {
            const v = ev(x, ctx);
            if (!nullish(v)) {
                return v;
            }
        }
        return null;
    },
    $switch: (arg, ctx, ev) => {
        for (const b of arg.branches) {
            if (truthy(ev(b.case, ctx))) {
                return ev(b.then, ctx);
            }
        }
        if (!('default' in arg)) {
            throw new NosqlError('PlanExecutor error: $switch could not find a matching branch and no default was specified');
        }
        return ev(arg.default, ctx);
    },
    $let: (arg, ctx, ev) => {
        const vars = {...ctx.vars};
        for (const k of Object.keys(arg.vars)) {
            vars[k] = ev(arg.vars[k], ctx);
        }
        return ev(arg.in, {...ctx, vars});
    },
    $map: (arg, ctx, ev) => {
        const list = ev(arg.input, ctx);
        if (nullish(list)) {
            return null;
        }
        const name = arg.as ?? 'this';
        return list.map((item) => ev(arg.in, {...ctx, vars: {...ctx.vars, [name]: item}}));
    },
    $filter: (arg, ctx, ev) => {
        const list = ev(arg.input, ctx);
        if (nullish(list)) {
            return null;
        }
        const name = arg.as ?? 'this';
        return list.filter((item) => truthy(ev(arg.cond, {...ctx, vars: {...ctx.vars, [name]: item}})));
    },
    $reduce: (arg, ctx, ev) => {
        const list = ev(arg.input, ctx);
        if (nullish(list)) {
            return null;
        }
        let acc = ev(arg.initialValue, ctx);
        for (const item of list) {
            acc = ev(arg.in, {...ctx, vars: {...ctx.vars, value: acc, 'this': item}});
        }
        return acc;
    },
};

const variableOf = (e, ctx) => {
    const [name, ...path] = e.slice(2).split('.');
    if (name === 'REMOVE') {
        return undefined;
    }
    const vars = ctx.vars || {};
    let base;
    if (name === 'ROOT' || name === 'CURRENT') {
        base = ctx.root;
    } else if (name in vars) {
        base = vars[name];
    } else {
        throw new NosqlError(`PlanExecutor error: Use of undefined variable: ${name}`);
    }
    return path.length ? fieldValue(base, path) : base;
};

const operatorOf = (op, arg, ctx) => {
    if (LAZY[op]) {
        return LAZY[op](arg, ctx, evalExpr);
    }
    if (EAGER[op]) {
        return EAGER[op](Array.isArray(arg) ? arg.map((x) => evalExpr(x, ctx)) : [evalExpr(arg, ctx)]);
    }
    throw new NosqlError(`Invalid $project :: caused by :: Unrecognized expression '${op}'`);
};

/**
 * Evaluate an expression for the document in ctx.root.
 *
 * @param {*} e Expression: "$field", "$$VAR", a literal, an array, an object or {$operator: arguments}
 * @param {{root: Object, vars: Object}} ctx The document and the variables
 * @returns {*} The value; undefined when the field is missing
 */
export const evalExpr = (e, ctx) => {
    if (typeof e === 'string' && e[0] === '$') {
        return e[1] === '$' ? variableOf(e, ctx) : fieldValue(ctx.root, e.slice(1).split('.'));
    }
    if (Array.isArray(e)) {
        return e.map((x) => evalExpr(x, ctx));
    }
    if (!isDoc(e)) {
        return e;
    }
    const keys = Object.keys(e);
    if (keys.length === 1 && keys[0][0] === '$') {
        return operatorOf(keys[0], e[keys[0]], ctx);
    }
    if (keys.some((k) => k[0] === '$')) {
        throw new NosqlError('an expression specification must contain exactly one field, the name of the expression');
    }
    const out = {};
    for (const k of keys) {
        const v = evalExpr(e[k], ctx);
        if (v !== undefined) {
            out[k] = v;
        }
    }
    return out;
};

/**
 * @param {*} v A value
 * @returns {string} The value as text in an error message
 */
export const show = (v) => format(clone(v));
