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
 * Values of the document model (MongoDB): ObjectId, BSON type order, comparison, deep copy and the text of mongosh.
 *
 * @module     filter_dblab/engine/nosql/values-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The identifier of a document. The hex text is 24 characters, as in MongoDB. */
export class ObjectId {
    /**
     * @param {string} hex 24 hexadecimal characters
     */
    constructor(hex) {
        this.hex = String(hex).toLowerCase();
    }

    /**
     * @returns {string} The hexadecimal text
     */
    toString() {
        return this.hex;
    }
}

/**
 * Next identifier of a sequence: 8 hex of "time", then a counter. The sequence is deterministic, so a reset gives the
 * same identifiers and the tests can compare them.
 *
 * @param {{n: number}} state Counter holder
 * @returns {ObjectId}
 */
export const nextObjectId = (state) => {
    state.n += 1;
    return new ObjectId('65a1b2c3' + '0000000000' + state.n.toString(16).padStart(6, '0'));
};

/**
 * @param {*} v Any value
 * @returns {boolean} True for a plain object (a document), not an array, date, regex or ObjectId
 */
export const isDoc = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) &&
    !(v instanceof Date) && !(v instanceof RegExp) && !(v instanceof ObjectId);

/**
 * Deep copy that keeps ObjectId, Date and RegExp.
 *
 * @param {*} v Any value
 * @returns {*}
 */
export const clone = (v) => {
    if (Array.isArray(v)) {
        return v.map(clone);
    }
    if (v instanceof ObjectId) {
        return new ObjectId(v.hex);
    }
    if (v instanceof Date) {
        return new Date(v.getTime());
    }
    if (v instanceof RegExp) {
        return new RegExp(v.source, v.flags);
    }
    if (isDoc(v)) {
        const out = {};
        for (const key of Object.keys(v)) {
            out[key] = clone(v[key]);
        }
        return out;
    }
    return v;
};

/**
 * Rank of the type in the order of BSON comparison.
 *
 * @param {*} v Any value
 * @returns {number}
 */
export const typeRank = (v) => {
    if (v === undefined || v === null) {
        return 1;
    }
    if (typeof v === 'number') {
        return 2;
    }
    if (typeof v === 'string') {
        return 3;
    }
    if (Array.isArray(v)) {
        return 5;
    }
    if (v instanceof ObjectId) {
        return 6;
    }
    if (typeof v === 'boolean') {
        return 7;
    }
    if (v instanceof Date) {
        return 8;
    }
    if (v instanceof RegExp) {
        return 9;
    }
    return 4;
};

/**
 * Name of the type as $type reports it.
 *
 * @param {*} v Any value
 * @returns {string}
 */
export const typeName = (v) => {
    const names = {'1': 'null', '3': 'string', '5': 'array', '6': 'objectId', '7': 'bool', '8': 'date', '9': 'regex',
        '4': 'object'};
    const rank = typeRank(v);
    if (rank === 2) {
        return Number.isInteger(v) ? 'int' : 'double';
    }
    return names[rank];
};

const sign = (a, b) => (a < b ? -1 : Number(a > b));

const compareArrays = (a, b) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
        const c = compare(a[i], b[i]);
        if (c !== 0) {
            return c;
        }
    }
    return a.length - b.length;
};

const compareDocs = (a, b) => {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    const n = Math.min(ka.length, kb.length);
    for (let i = 0; i < n; i++) {
        if (ka[i] !== kb[i]) {
            return sign(ka[i], kb[i]);
        }
        const c = compare(a[ka[i]], b[kb[i]]);
        if (c !== 0) {
            return c;
        }
    }
    return ka.length - kb.length;
};

/**
 * Compare two values in the order of MongoDB: by type first, then by value.
 *
 * @param {*} a First value
 * @param {*} b Second value
 * @returns {number} Negative, zero or positive
 */
export const compare = (a, b) => {
    const ra = typeRank(a);
    const rb = typeRank(b);
    if (ra !== rb) {
        return sign(ra, rb);
    }
    switch (ra) {
        case 1:
            return 0;
        case 2:
        case 3:
            return sign(a, b);
        case 6:
            return sign(a.hex, b.hex);
        case 7:
            return Number(a) - Number(b);
        case 8:
            return a.getTime() - b.getTime();
        case 9:
            return sign(String(a), String(b));
        case 5:
            return compareArrays(a, b);
        default:
            return compareDocs(a, b);
    }
};

/**
 * @param {*} a First value
 * @param {*} b Second value
 * @returns {boolean} True when the values are equal in the sense of MongoDB (null equals a missing value)
 */
export const equals = (a, b) => compare(a, b) === 0;

const quote = (s) => {
    const body = s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
    return body.includes("'") && !body.includes('"') ? `"${body}"` : `'${body.replace(/'/g, "\\'")}'`;
};

const KEY_OK = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * A value as mongosh prints it: unquoted keys, single quoted strings, ObjectId('...'), ISODate('...').
 * A short value is on one line, a long one is indented.
 *
 * @param {*} v Any value
 * @param {number} [depth=0] Current indentation level
 * @returns {string}
 */
export const format = (v, depth = 0) => {
    if (v === undefined) {
        return 'undefined';
    }
    if (v === null) {
        return 'null';
    }
    if (typeof v === 'string') {
        return quote(v);
    }
    if (typeof v === 'number' || typeof v === 'boolean') {
        return String(v);
    }
    if (v instanceof ObjectId) {
        return `ObjectId('${v.hex}')`;
    }
    if (v instanceof Date) {
        return isNaN(v.getTime()) ? 'Invalid Date' : `ISODate('${v.toISOString()}')`;
    }
    if (v instanceof RegExp) {
        return String(v);
    }
    const isArr = Array.isArray(v);
    const items = isArr ? v.map((x) => format(x, depth + 1)) :
        Object.keys(v).map((k) => `${KEY_OK.test(k) ? k : quote(k)}: ${format(v[k], depth + 1)}`);
    if (!items.length) {
        return isArr ? '[]' : '{}';
    }
    const [open, close] = isArr ? ['[', ']'] : ['{', '}'];
    const flat = `${open} ${items.join(', ')} ${close}`;
    if (flat.length <= 72 && !flat.includes('\n')) {
        return flat;
    }
    const pad = '  '.repeat(depth + 1);
    return `${open}\n${items.map((s) => pad + s).join(',\n')}\n${'  '.repeat(depth)}${close}`;
};
