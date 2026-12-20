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
 * Paths of the document model: reading and changing a field by a dotted path ("address.city", "items.0.qty",
 * "scores.$[]").
 *
 * @module     filter_dblab/engine/nosql/mongo_path-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {isDoc, format} from './values-lazy';
import {NosqlError} from './mongo_parse-lazy';

/** Returned by the function of modifyPath to delete the field. */
export const REMOVE = Symbol('remove');

const collect = (cur, parts, i, out) => {
    if (i === parts.length) {
        out.push(cur);
        if (Array.isArray(cur)) {
            out.push(...cur);
        }
        return;
    }
    if (Array.isArray(cur)) {
        const idx = /^\d+$/.test(parts[i]) ? Number(parts[i]) : -1;
        if (idx >= 0 && idx < cur.length) {
            collect(cur[idx], parts, i + 1, out);
        }
        for (const e of cur) {
            if (isDoc(e)) {
                collect(e, parts, i, out);
            }
        }
        return;
    }
    if (isDoc(cur) && Object.prototype.hasOwnProperty.call(cur, parts[i])) {
        collect(cur[parts[i]], parts, i + 1, out);
    }
};

/**
 * Every value a query can see at the path: through arrays of documents, and the elements of an array at the end.
 *
 * @param {Object} doc The document
 * @param {string} path Dotted path
 * @returns {Array} Candidate values; empty when the field is missing
 */
export const candidates = (doc, path) => {
    const out = [];
    collect(doc, path.split('.'), 0, out);
    return out;
};

const fieldOf = (cur, parts) => {
    if (!parts.length) {
        return cur;
    }
    if (Array.isArray(cur)) {
        return cur.filter(isDoc).map((e) => fieldOf(e, parts)).filter((v) => v !== undefined);
    }
    if (isDoc(cur) && Object.prototype.hasOwnProperty.call(cur, parts[0])) {
        return fieldOf(cur[parts[0]], parts.slice(1));
    }
    return undefined;
};

/**
 * The value of "$a.b" in an expression: a path through an array gives the array of the values.
 *
 * @param {*} doc The document (or a part of it)
 * @param {string[]} parts The path split at the dots
 * @returns {*} The value, or undefined when missing
 */
export const fieldValue = (doc, parts) => fieldOf(doc, parts);

/**
 * Change the field at the path in place.
 *
 * @param {Object|Array} cur The document
 * @param {string[]} parts The path split at the dots
 * @param {Function} fn Gets the old value (undefined when missing), returns the new one or REMOVE
 * @param {boolean} [create=true] Create the missing parts of the path
 */
export const modifyPath = (cur, parts, fn, create = true) => {
    const [k, ...rest] = parts;
    if (Array.isArray(cur)) {
        if (k === '$[]') {
            cur.forEach((e, i) => {
                if (rest.length) {
                    modifyPath(e, rest, fn, create);
                } else {
                    const v = fn(e);
                    cur[i] = v === REMOVE ? null : v;
                }
            });
            return;
        }
        const i = Number(k);
        if (!Number.isInteger(i) || i < 0) {
            throw new NosqlError(`Cannot apply the field name '${k}' to an array`);
        }
        if (i >= cur.length && !create) {
            return;
        }
        while (cur.length <= i) {
            cur.push(null);
        }
        if (!rest.length) {
            const v = fn(cur[i]);
            cur[i] = v === REMOVE ? null : v;
            return;
        }
        if (cur[i] === null) {
            cur[i] = {};
        }
        modifyPath(cur[i], rest, fn, create);
        return;
    }
    if (!rest.length) {
        if (!create && !(k in cur)) {
            return;
        }
        const v = fn(cur[k]);
        if (v === REMOVE) {
            delete cur[k];
        } else {
            cur[k] = v;
        }
        return;
    }
    let next = cur[k];
    if (next === undefined) {
        if (!create) {
            return;
        }
        next = {};
        cur[k] = next;
    } else if (!isDoc(next) && !Array.isArray(next)) {
        if (!create) {
            return;
        }
        throw new NosqlError(`Cannot create field '${rest[0]}' in element { ${k}: ${format(next)} }`);
    }
    modifyPath(next, rest, fn, create);
};

/**
 * Set the field at the path.
 *
 * @param {Object} doc The document
 * @param {string} path Dotted path
 * @param {*} value New value; a function is called with a copy source for every array element
 */
export const setPath = (doc, path, value) => {
    modifyPath(doc, path.split('.'), () => value);
};
