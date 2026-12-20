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
 * Reader of the MongoDB shell syntax: relaxed JSON (unquoted keys, single quotes, comments, regular expressions,
 * ObjectId, ISODate) and the statements db.collection.method(...).chain(...). Nothing is evaluated as JavaScript.
 *
 * @module     filter_dblab/engine/nosql/mongo_parse-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {ObjectId} from './values-lazy';

/** An error of a statement; the message is shown to the student as it is. */
export class NosqlError extends Error {
}

const IDENT_START = /[A-Za-z_$]/;
const IDENT_PART = /[A-Za-z0-9_$]/;

/** Reads a text from left to right. */
class Reader {
    /**
     * @param {string} src Text to read
     */
    constructor(src) {
        this.src = src;
        this.i = 0;
    }

    /** Skip white space, // comments and block comments. */
    ws() {
        for (;;) {
            const c = this.src[this.i];
            if (c !== undefined && /\s/.test(c)) {
                this.i++;
            } else if (c === '/' && this.src[this.i + 1] === '/') {
                while (this.i < this.src.length && this.src[this.i] !== '\n') {
                    this.i++;
                }
            } else if (c === '/' && this.src[this.i + 1] === '*') {
                const end = this.src.indexOf('*/', this.i + 2);
                this.i = end < 0 ? this.src.length : end + 2;
            } else {
                return;
            }
        }
    }

    /**
     * @returns {string|undefined} The next character after the white space
     */
    peek() {
        this.ws();
        return this.src[this.i];
    }

    /**
     * Consume the character or fail.
     *
     * @param {string} ch The expected character
     */
    expect(ch) {
        if (this.peek() !== ch) {
            throw new NosqlError(this.found(`"${ch}"`));
        }
        this.i++;
    }

    /**
     * @param {string} wanted What was expected
     * @returns {string} The text of a syntax error
     */
    found(wanted) {
        const c = this.src[this.i];
        return `SyntaxError: expected ${wanted}, found ${c === undefined ? 'the end of the text' : `"${c}"`}`;
    }

    /**
     * @returns {string|null} An identifier, or null when none starts here
     */
    ident() {
        this.ws();
        if (!IDENT_START.test(this.src[this.i] ?? '')) {
            return null;
        }
        const start = this.i;
        while (IDENT_PART.test(this.src[this.i] ?? '')) {
            this.i++;
        }
        return this.src.slice(start, this.i);
    }
}

const readString = (r) => {
    const quote = r.src[r.i++];
    let out = '';
    for (;;) {
        const c = r.src[r.i++];
        if (c === undefined) {
            throw new NosqlError('SyntaxError: the string is not closed');
        }
        if (c === quote) {
            return out;
        }
        if (c === '\\') {
            const n = r.src[r.i++];
            const map = {n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', '0': '\0'};
            if (n === 'u') {
                out += String.fromCharCode(parseInt(r.src.slice(r.i, r.i + 4), 16));
                r.i += 4;
            } else {
                out += map[n] ?? n;
            }
        } else {
            out += c;
        }
    }
};

const readRegex = (r) => {
    r.i++;
    let body = '';
    let inClass = false;
    for (;;) {
        const c = r.src[r.i++];
        if (c === undefined || c === '\n') {
            throw new NosqlError('SyntaxError: the regular expression is not closed');
        }
        if (c === '\\') {
            body += c + (r.src[r.i++] ?? '');
            continue;
        }
        if (c === '[') {
            inClass = true;
        } else if (c === ']') {
            inClass = false;
        } else if (c === '/' && !inClass) {
            break;
        }
        body += c;
    }
    let flags = '';
    while (/[gimsuy]/.test(r.src[r.i] ?? '')) {
        flags += r.src[r.i++];
    }
    try {
        return new RegExp(body, flags);
    } catch (e) {
        throw new NosqlError(`SyntaxError: invalid regular expression /${body}/`);
    }
};

const readNumber = (r) => {
    const m = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(r.src.slice(r.i));
    if (!m) {
        throw new NosqlError(r.found('a number'));
    }
    r.i += m[0].length;
    return Number(m[0]);
};

const readArgs = (r, parseVal) => {
    const args = [];
    r.expect('(');
    while (r.peek() !== ')') {
        args.push(parseVal(r));
        if (r.peek() === ',') {
            r.i++;
        } else if (r.peek() !== ')') {
            throw new NosqlError(r.found('"," or ")"'));
        }
    }
    r.i++;
    return args;
};

const makeDate = (args) => {
    if (!args.length) {
        return new Date();
    }
    if (args.length === 1) {
        const d = new Date(typeof args[0] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args[0]) ? `${args[0]}T00:00:00Z` : args[0]);
        if (isNaN(d.getTime())) {
            throw new NosqlError('Error: invalid date');
        }
        return d;
    }
    return new Date(Date.UTC(args[0], args[1] || 0, args[2] || 1, args[3] || 0, args[4] || 0, args[5] || 0, args[6] || 0));
};

const construct = (name, args) => {
    switch (name) {
        case 'ObjectId':
            if (!args.length) {
                return new ObjectId('65a1b2c3' + Date.now().toString(16).padStart(16, '0'));
            }
            if (!/^[0-9a-fA-F]{24}$/.test(String(args[0]))) {
                throw new NosqlError('BSONError: ObjectId needs 24 hexadecimal characters');
            }
            return new ObjectId(args[0]);
        case 'ISODate':
        case 'Date':
            return makeDate(args);
        case 'NumberInt':
        case 'NumberLong':
        case 'NumberDecimal':
        case 'Double':
            return Number(args[0]);
        default:
            return undefined;
    }
};

const readKey = (r) => {
    const key = r.ident();
    if (key !== null) {
        return key;
    }
    const q = r.peek();
    if (q === '"' || q === "'") {
        return readString(r);
    }
    if (/[\d-]/.test(q ?? '')) {
        return String(readNumber(r));
    }
    throw new NosqlError(r.found('a field name'));
};

const readList = (r, close, readItem) => {
    const out = [];
    while (r.peek() !== close) {
        out.push(readItem());
        if (r.peek() === ',') {
            r.i++;
        } else if (r.peek() !== close) {
            throw new NosqlError(r.found(`"," or "${close}"`));
        }
    }
    r.i++;
    return out;
};

const FIXED = new Map([['true', true], ['false', false], ['null', null], ['undefined', undefined], ['NaN', NaN],
    ['Infinity', Infinity]]);

const readWord = (r) => {
    let name = r.ident();
    if (name === null) {
        throw new NosqlError(r.found('a value'));
    }
    if (name === 'new') {
        name = r.ident();
    }
    if (FIXED.has(name)) {
        return FIXED.get(name);
    }
    if (r.peek() === '(') {
        const made = construct(name, readArgs(r, readValue));
        if (made !== undefined) {
            return made;
        }
    }
    throw new NosqlError(`ReferenceError: ${name} is not defined`);
};

/**
 * Read one value.
 *
 * @param {Reader} r The reader
 * @returns {*} The value
 */
export const readValue = (r) => {
    const c = r.peek();
    if (c === '{') {
        r.i++;
        const out = {};
        readList(r, '}', () => {
            const key = readKey(r);
            r.expect(':');
            out[key] = readValue(r);
        });
        return out;
    }
    if (c === '[') {
        r.i++;
        return readList(r, ']', () => readValue(r));
    }
    if (c === '"' || c === "'") {
        return readString(r);
    }
    if (c === '/') {
        return readRegex(r);
    }
    if (c !== undefined && /[\d.-]/.test(c)) {
        return readNumber(r);
    }
    return readWord(r);
};

/**
 * Read the statements of a text.
 *
 * @param {string} text The text of the student
 * @returns {Array<{src: string, kind: string, coll?: string, method?: string, args?: Array, chain?: Array}>}
 */
export const parseStatements = (text) => {
    const r = new Reader(text);
    const out = [];
    for (;;) {
        while (r.peek() === ';') {
            r.i++;
        }
        if (r.peek() === undefined) {
            return out;
        }
        const start = r.i;
        const head = r.ident();
        if (head === 'show') {
            const what = r.ident();
            out.push({src: text.slice(start, r.i).trim(), kind: 'show', what});
            continue;
        }
        if (head !== 'db') {
            throw new NosqlError(head === null ? r.found('"db"') : `ReferenceError: ${head} is not defined (start with db.)`);
        }
        r.expect('.');
        let name = r.ident();
        if (name === null) {
            throw new NosqlError(r.found('a collection or a method'));
        }
        let coll = null;
        let method;
        let args;
        if (name === 'getCollection') {
            [coll] = readArgs(r, readValue);
            r.expect('.');
            method = r.ident();
            args = readArgs(r, readValue);
        } else if (r.peek() === '(') {
            method = name;
            args = readArgs(r, readValue);
        } else {
            coll = name;
            r.expect('.');
            method = r.ident();
            if (method === null) {
                throw new NosqlError(r.found('a method'));
            }
            if (r.peek() !== '(') {
                throw new NosqlError(`TypeError: db.${coll}.${method} is not a function`);
            }
            args = readArgs(r, readValue);
        }
        const chain = [];
        let end = r.i;
        while (r.peek() === '.') {
            r.i++;
            name = r.ident();
            if (name === null) {
                throw new NosqlError(r.found('a method'));
            }
            chain.push({method: name, args: readArgs(r, readValue)});
            end = r.i;
        }
        out.push({src: text.slice(start, end).trim(), kind: 'call', coll, method, args, chain});
    }
};
