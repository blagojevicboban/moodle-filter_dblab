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
 * Functional dependencies and normalisation. Sets of attributes are bit masks.
 *
 * qtype_dblab has the same algorithms in PHP (classes/local/normalize.php), so a change here belongs there too.
 *
 * @module     filter_dblab/engine/normalize-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

// Sets of attributes are bit masks, so bit operators are the plain way to write them here.
/* eslint-disable no-bitwise */

export const MAX_ATTRIBUTES = 15;
const MAX_DEPENDENCIES = 60;
const NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u;

/**
 * Error of a problem text, with a code for the localised message and the offending text.
 */
export class FdError extends Error {
    /**
     * @param {string} code Message code
     * @param {string} [detail=''] Offending text
     */
    constructor(code, detail = '') {
        super(detail ? `${code}: ${detail}` : code);
        this.code = code;
        this.detail = detail;
    }
}

const size = (mask) => {
    let count = 0;
    for (let m = mask; m; m &= m - 1) {
        count++;
    }
    return count;
};

/**
 * Read a set of attributes such as "A, B" (or "AB" when every attribute is one letter).
 *
 * @param {string[]} attributes Attributes of the relation
 * @param {string} text Set
 * @returns {number} Bit mask
 */
export const parseSet = (attributes, text) => {
    const known = attributes.map((a) => a.toLowerCase());
    const compact = known.every((a) => a.length === 1);
    let mask = 0;
    for (const part of text.replace(/[{}]/g, ' ').split(/[\s,]+/).filter(Boolean)) {
        let names = [part.toLowerCase()];
        if (!known.includes(names[0]) && compact) {
            names = [...names[0]];
        }
        for (const name of names) {
            const index = known.indexOf(name);
            if (index < 0) {
                throw new FdError('unknownattr', part);
            }
            mask |= 1 << index;
        }
    }
    return mask;
};

/**
 * Read a relation such as "R(A, B, C)".
 *
 * @param {string} text Relation
 * @returns {{name: string, attributes: string[]}}
 */
export const parseRelation = (text) => {
    const match = /^\s*([\p{L}_][\p{L}\p{N}_]*)\s*\(([^()]*)\)\s*$/u.exec(text);
    const attributes = match ? match[2].split(',').map((a) => a.trim()).filter(Boolean) : [];
    if (!attributes.length || !attributes.every((a) => NAME.test(a))) {
        throw new FdError('relation', text.trim());
    }
    if (new Set(attributes.map((a) => a.toLowerCase())).size !== attributes.length) {
        throw new FdError('relation', text.trim());
    }
    if (attributes.length > MAX_ATTRIBUTES) {
        throw new FdError('toolarge');
    }
    return {name: match[1], attributes};
};

/**
 * Read dependencies such as "A, B -> C; C -> D", split into single attributes on the right.
 *
 * @param {string[]} attributes Attributes of the relation
 * @param {string} text Dependencies, separated by semicolons or new lines
 * @returns {Array<{left: number, right: number}>}
 */
export const parseDependencies = (attributes, text) => {
    const result = [];
    for (const line of text.split(/[;\n]/).map((l) => l.trim()).filter(Boolean)) {
        const sides = line.split(/->|→/);
        if (sides.length !== 2) {
            throw new FdError('dependency', line);
        }
        const left = parseSet(attributes, sides[0]);
        const right = parseSet(attributes, sides[1]);
        if (!left || !right) {
            throw new FdError('dependency', line);
        }
        attributes.forEach((a, i) => {
            if (right & ~left & (1 << i)) {
                result.push({left, right: 1 << i});
            }
        });
    }
    if (result.length > MAX_DEPENDENCIES) {
        throw new FdError('toolarge');
    }
    return result;
};

/**
 * Read the relations of a decomposition such as "R1(A, B); R2(B, C)".
 *
 * @param {string[]} attributes Attributes of the relation
 * @param {string} text Decomposition
 * @returns {number[]}
 */
export const parseDecomposition = (attributes, text) => {
    const parts = [...text.matchAll(/\(([^()]*)\)/g)].map((m) => parseSet(attributes, m[1]));
    const rest = text.replace(/[\p{L}_]?[\p{L}\p{N}_]*\s*\([^()]*\)/gu, '').replace(/[\s;,]/g, '');
    if (!parts.length || parts.length > MAX_ATTRIBUTES * 2 || rest || parts.includes(0)) {
        throw new FdError('decomposition', text.trim());
    }
    return parts;
};

/**
 * Read a whole problem: a relation, its dependencies and optional "closure:" and "decomposition:" lines.
 *
 * @param {string} text Problem; "--" starts a comment
 * @returns {{name: string, attributes: string[], dependencies: Array, closures: number[], decomposition: number[]|null}}
 */
export const parseProblem = (text) => {
    let relation = null;
    const dependencies = [];
    const closures = [];
    let decomposition = null;
    for (const raw of text.split('\n')) {
        const line = raw.replace(/--.*$/, '').trim();
        if (!line) {
            continue;
        }
        const command = /^(closure|zatvorenje|decomposition|dekompozicija)\s*:(.*)$/i.exec(line);
        if (!relation) {
            relation = parseRelation(line);
        } else if (command && /^[cz]/i.test(command[1])) {
            closures.push(parseSet(relation.attributes, command[2]));
        } else if (command) {
            decomposition = parseDecomposition(relation.attributes, command[2]);
        } else {
            dependencies.push(line);
        }
    }
    if (!relation) {
        throw new FdError('relation', '');
    }
    return {...relation, dependencies: parseDependencies(relation.attributes, dependencies.join('\n')), closures, decomposition};
};

/**
 * Closure of a set of attributes.
 *
 * @param {number} set Attributes
 * @param {Array<{left: number, right: number}>} dependencies Dependencies
 * @returns {number}
 */
export const closure = (set, dependencies) => {
    let result = set;
    let grown = true;
    while (grown) {
        grown = false;
        for (const {left, right} of dependencies) {
            if ((result & left) === left && (result & right) !== right) {
                result |= right;
                grown = true;
            }
        }
    }
    return result;
};

/**
 * The subsets of a set of attributes, smaller ones first.
 *
 * @param {number} set Attributes
 * @returns {number[]}
 */
const subsets = (set) => {
    const result = [];
    for (let s = set; s; s = (s - 1) & set) {
        result.push(s);
    }
    return result.sort((a, b) => size(a) - size(b) || a - b);
};

/**
 * Candidate keys of a relation, or of a part of it under the projected dependencies.
 *
 * @param {number} relation Attributes of the relation
 * @param {Array} dependencies Dependencies
 * @returns {number[]}
 */
export const candidateKeys = (relation, dependencies) => {
    const keys = [];
    for (const set of subsets(relation)) {
        if (!keys.some((k) => (set & k) === k) && (closure(set, dependencies) & relation) === relation) {
            keys.push(set);
        }
    }
    return keys;
};

/**
 * A minimal cover: single attributes on the right, nothing extraneous on the left, nothing redundant.
 *
 * @param {Array} dependencies Dependencies with single attributes on the right
 * @returns {Array<{left: number, right: number}>}
 */
export const minimalCover = (dependencies) => {
    let cover = dependencies.map((d) => ({...d}));
    for (const dependency of cover) {
        for (let bit = 1; bit <= dependency.left; bit <<= 1) {
            const smaller = dependency.left & ~bit;
            if (dependency.left & bit && smaller && closure(smaller, cover) & dependency.right) {
                dependency.left = smaller;
            }
        }
    }
    cover = cover.filter((d, i) => cover.findIndex((o) => o.left === d.left && o.right === d.right) === i);
    for (let i = 0; i < cover.length;) {
        const others = cover.filter((d, j) => j !== i);
        if (closure(cover[i].left, others) & cover[i].right) {
            cover = others;
        } else {
            i++;
        }
    }
    return cover;
};

/**
 * The highest normal form of a relation (1NF is assumed: values are atomic), with the violating dependencies.
 *
 * @param {number} relation Attributes of the relation
 * @param {Array} dependencies Dependencies of the whole relation
 * @returns {{form: string, keys: number[], prime: number, partial: Array, transitive: Array, bcnf: Array}}
 */
export const normalForm = (relation, dependencies) => {
    const keys = candidateKeys(relation, dependencies);
    const prime = keys.reduce((all, k) => all | k, 0);
    const whole = dependencies.every((d) => !((d.left | d.right) & ~relation));
    // For a part of the relation every projected dependency has to be looked at.
    const own = whole ? dependencies : subsets(relation).flatMap((left) => {
        const right = closure(left, dependencies) & relation & ~left;
        return subsets(right).filter((r) => size(r) === 1).map((r) => ({left, right: r}));
    });
    const partial = [];
    const proper = [...new Set(keys.flatMap((k) => subsets(k).filter((s) => s !== k)))]
        .sort((a, b) => size(a) - size(b) || a - b);
    for (const left of proper) {
        const determined = closure(left, dependencies) & relation & ~left & ~prime;
        for (let bit = 1; bit <= determined; bit <<= 1) {
            // Only the smallest part of a key is reported.
            if (determined & bit && !partial.some((p) => p.right === bit && (left & p.left) === p.left)) {
                partial.push({left, right: bit});
            }
        }
    }
    const loose = own.filter((d) => !(d.left & d.right) && (closure(d.left, dependencies) & relation) !== relation);
    const third = loose.filter((d) => !(d.right & prime));
    const transitive = third.filter((d) => !keys.some((k) => (k & d.left) === d.left));
    let form = 'BCNF';
    if (partial.length) {
        form = '1NF';
    } else if (third.length) {
        form = '2NF';
    } else if (loose.length) {
        form = '3NF';
    }
    return {form, keys, prime, partial, transitive, bcnf: loose};
};

/**
 * A lossless, dependency preserving decomposition into 3NF (synthesis from the minimal cover).
 *
 * @param {number} relation Attributes of the relation
 * @param {Array} dependencies Dependencies
 * @returns {number[]}
 */
export const decompose = (relation, dependencies) => {
    const groups = new Map();
    for (const {left, right} of minimalCover(dependencies)) {
        groups.set(left, (groups.get(left) || left) | right);
    }
    let parts = [...groups.values()];
    const keys = candidateKeys(relation, dependencies);
    if (!parts.some((p) => keys.some((k) => (p & k) === k))) {
        parts.push(keys[0]);
    }
    // Attributes outside every dependency belong to every key, so the key relation already holds them.
    parts = parts.filter((p, i) => !parts.some((o, j) => j !== i && (o & p) === p && (o !== p || j < i)));
    return parts;
};

/**
 * Make two symbols of one column of the tableau equal.
 *
 * @param {Array<number[]>} rows Tableau
 * @param {number} column Column
 * @param {number} first Row
 * @param {number} second Row
 * @returns {boolean} Whether anything changed
 */
const equate = (rows, column, first, second) => {
    const a = rows[first][column];
    const b = rows[second][column];
    if (a === b) {
        return false;
    }
    rows.forEach((row) => {
        row[column] = row[column] === Math.max(a, b) ? Math.min(a, b) : row[column];
    });
    return true;
};

/**
 * Whether the natural join of the parts gives back exactly the relation (the chase test).
 *
 * @param {number} count Number of attributes
 * @param {number[]} parts Parts
 * @param {Array} dependencies Dependencies
 * @returns {boolean}
 */
export const isLossless = (count, parts, dependencies) => {
    // Symbol 0 is the distinguished value of its column.
    const rows = parts.map((part, r) => Array.from({length: count}, (v, c) => part & (1 << c) ? 0 : r + 1));
    const columns = (mask) => Array.from({length: count}, (v, c) => c).filter((c) => mask & (1 << c));
    const apply = ({left, right}) => {
        let changed = false;
        rows.forEach((a, i) => rows.forEach((b, j) => {
            if (columns(left).every((c) => a[c] === b[c])) {
                columns(right).forEach((c) => {
                    changed = equate(rows, c, i, j) || changed;
                });
            }
        }));
        return changed;
    };
    while (dependencies.map(apply).includes(true)) {
        continue;
    }
    return rows.some((row) => row.every((v) => v === 0));
};

/**
 * The dependencies which cannot be checked inside the parts.
 *
 * @param {number[]} parts Parts
 * @param {Array} dependencies Dependencies
 * @returns {Array}
 */
export const lostDependencies = (parts, dependencies) => dependencies.filter(({left, right}) => {
    let known = left;
    let grown = true;
    while (grown) {
        grown = false;
        for (const part of parts) {
            const next = known | (closure(known & part, dependencies) & part);
            grown = grown || next !== known;
            known = next;
        }
    }
    return (known & right) !== right;
});

/**
 * Check a decomposition of a relation.
 *
 * @param {number} count Number of attributes
 * @param {number[]} parts Parts
 * @param {Array} dependencies Dependencies
 * @returns {{covers: boolean, lossless: boolean, lost: Array, forms: string[], is3nf: boolean}}
 */
export const checkDecomposition = (count, parts, dependencies) => {
    const covers = parts.reduce((all, p) => all | p, 0) === (1 << count) - 1;
    const forms = parts.map((p) => normalForm(p, dependencies).form);
    return {
        covers,
        lossless: covers && isLossless(count, parts, dependencies),
        lost: lostDependencies(parts, dependencies),
        forms,
        is3nf: forms.every((f) => f === '3NF' || f === 'BCNF'),
    };
};

/**
 * Names of the attributes in a set.
 *
 * @param {string[]} attributes Attributes of the relation
 * @param {number} mask Set
 * @returns {string}
 */
export const setText = (attributes, mask) => attributes.filter((a, i) => mask & (1 << i)).join(', ');
