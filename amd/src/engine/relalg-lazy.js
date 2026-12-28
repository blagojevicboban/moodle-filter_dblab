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
 * Relational algebra: parser, translation to SQLite and the reverse for simple queries.
 *
 * qtype_dblab has the same translation in PHP (classes/local/relalg.php), so a change here belongs there too.
 *
 * @module     filter_dblab/engine/relalg-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const MAX_TEXT = 4000;
const MAX_SQL = 100000;

const SYMBOLS = {
    'σ': 'select', 'π': 'project', 'ρ': 'rename', '⋈': 'join', '⨝': 'join', '×': 'times', '∪': 'union',
    '∩': 'intersect', '−': 'minus', '-': 'minus', '÷': 'divide',
};
const WORDS = {
    select: 'select', project: 'project', rename: 'rename', join: 'join', times: 'times', cross: 'times',
    union: 'union', intersect: 'intersect', minus: 'minus', divide: 'divide',
};
const SIGN = {
    select: 'σ', project: 'π', rename: 'ρ', join: '⋈', times: '×', union: '∪', intersect: '∩', minus: '−', divide: '÷',
};
const UNARY = ['select', 'project', 'rename'];
const SET_SQL = {union: 'UNION', intersect: 'INTERSECT', minus: 'EXCEPT'};
const CONDITION_WORDS = ['AND', 'OR', 'NOT', 'IS', 'NULL', 'LIKE', 'IN', 'BETWEEN', 'TRUE', 'FALSE', 'ESCAPE'];
const CONDITION_SIGNS = {'∧': 'AND', '∨': 'OR', '¬': 'NOT', '≠': '<>', '≤': '<=', '≥': '>='};
const NAME = '[\\p{L}_][\\p{L}\\p{N}_]*';
const QUOTES = {"'": "'", '"': '"', '‘': '’', '“': '”'};

/**
 * Error of an expression, with a code for the localised message and the offending text.
 */
export class RaError extends Error {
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

const quoteName = (name) => `"${name.replace(/"/g, '""')}"`;
const quoteText = (text) => `'${text.replace(/'/g, "''")}'`;
const lower = (text) => text.toLowerCase();

/**
 * Read a quoted text which starts at the given position.
 *
 * @param {string} text Source
 * @param {number} start Position of the opening quote
 * @returns {{value: string, end: number}} Unquoted value and the position after the closing quote
 */
const readQuoted = (text, start) => {
    const close = QUOTES[text[start]];
    let value = '';
    for (let i = start + 1; i < text.length; i++) {
        if (text[i] === close) {
            if (text[i + 1] !== close) {
                return {value, end: i + 1};
            }
            i++;
        }
        value += text[i];
    }
    throw new RaError('syntax', text.slice(start));
};

/**
 * Read the argument in [ ] or { } which starts at the given position.
 *
 * @param {string} text Source
 * @param {number} start Position of the opening bracket
 * @returns {{value: string, end: number}} Argument and the position after the closing bracket
 */
const readArgument = (text, start) => {
    const open = text[start];
    const close = open === '[' ? ']' : '}';
    let depth = 1;
    let i = start + 1;
    while (i < text.length && depth) {
        if (QUOTES[text[i]]) {
            i = readQuoted(text, i).end;
            continue;
        }
        depth += text[i] === open ? 1 : 0;
        depth -= text[i] === close ? 1 : 0;
        i++;
    }
    if (depth) {
        throw new RaError('syntax', text.slice(start));
    }
    return {value: text.slice(start + 1, i - 1).trim(), end: i};
};

/**
 * Split an expression into tokens. The content of [ ] or { } is one token.
 *
 * @param {string} text Expression
 * @returns {Array<{type: string, value: string}>}
 */
const lex = (text) => {
    const tokens = [];
    const name = new RegExp(NAME, 'uy');
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        if (/\s/.test(ch)) {
            i++;
        } else if (text.startsWith('--', i)) {
            const end = text.indexOf('\n', i);
            i = end < 0 ? text.length : end + 1;
        } else if (ch === '[' || ch === '{') {
            const {value, end} = readArgument(text, i);
            tokens.push({type: 'arg', value});
            i = end;
        } else if (ch === '(' || ch === ')' || ch === ';') {
            tokens.push({type: ch, value: ch});
            i++;
        } else if (SYMBOLS[ch]) {
            tokens.push({type: 'op', value: SYMBOLS[ch], text: ch});
            i++;
            // The subscript sign of σ_{...} carries no meaning.
            if (text[i] === '_' && (text[i + 1] === '{' || text[i + 1] === '[')) {
                i++;
            }
        } else {
            name.lastIndex = i;
            const match = name.exec(text);
            if (!match) {
                throw new RaError('syntax', ch);
            }
            const word = WORDS[lower(match[0])];
            tokens.push(word ? {type: 'op', value: word, text: match[0]} : {type: 'name', value: match[0], text: match[0]});
            i += match[0].length;
        }
    }
    return tokens;
};

/**
 * Parse a script of expressions separated by semicolons.
 *
 * @param {string} text Script
 * @returns {Array<Object>} Syntax trees {op, name, arg, children}
 */
export const parseExpressions = (text) => {
    if (text.length > MAX_TEXT) {
        throw new RaError('toolong');
    }
    const tokens = lex(text);
    let pos = 0;
    const peek = () => tokens[pos] || {type: 'end', value: ''};
    const isOp = (...ops) => peek().type === 'op' && ops.includes(peek().value);
    const expect = (type) => {
        if (peek().type !== type) {
            throw new RaError('syntax', peek().text || peek().value || '…');
        }
        return tokens[pos++];
    };

    let expression = null;
    const primary = () => {
        const token = peek();
        if (token.type === '(') {
            pos++;
            const inner = expression();
            expect(')');
            return inner;
        }
        if (token.type === 'op' && UNARY.includes(token.value) && tokens[pos + 1]?.type === 'arg') {
            pos++;
            const arg = expect('arg').value;
            expect('(');
            const child = expression();
            expect(')');
            return {op: token.value, arg, children: [child]};
        }
        return {op: 'relation', name: expect('name').value, children: []};
    };
    const product = () => {
        let left = primary();
        while (isOp('join', 'times', 'divide')) {
            const op = tokens[pos++].value;
            const arg = op === 'join' && peek().type === 'arg' ? tokens[pos++].value : null;
            left = {op, arg, children: [left, primary()]};
        }
        return left;
    };
    const intersection = () => {
        let left = product();
        while (isOp('intersect')) {
            pos++;
            left = {op: 'intersect', children: [left, product()]};
        }
        return left;
    };
    expression = () => {
        let left = intersection();
        while (isOp('union', 'minus')) {
            const op = tokens[pos++].value;
            left = {op, children: [left, intersection()]};
        }
        return left;
    };

    const result = [];
    while (pos < tokens.length) {
        if (peek().type === ';') {
            pos++;
            continue;
        }
        result.push(expression());
        if (pos < tokens.length) {
            expect(';');
        }
    }
    if (!result.length) {
        throw new RaError('empty');
    }
    return result;
};

/**
 * Split a condition into SQL tokens, allowing only comparisons, logic, arithmetic and constants.
 *
 * @param {string} text Condition
 * @returns {Array<{type: string, value: string}>}
 */
const lexCondition = (text) => {
    const tokens = [];
    const word = new RegExp(`${NAME}(\\.${NAME})?`, 'uy');
    const number = /\d+(\.\d+)?/y;
    const sign = /<=|>=|<>|!=|\|\||[=<>+\-*/%(),]/y;
    const at = (regex, i) => {
        regex.lastIndex = i;
        return regex.exec(text)?.[0];
    };
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        let found;
        if (/\s/.test(ch)) {
            i++;
        } else if (QUOTES[ch]) {
            const {value, end} = readQuoted(text, i);
            tokens.push({type: 'text', value});
            i = end;
        } else if (CONDITION_SIGNS[ch]) {
            const value = CONDITION_SIGNS[ch];
            tokens.push({type: /^[A-Z]/.test(value) ? 'keyword' : 'sign', value});
            i++;
        } else if ((found = at(number, i))) {
            tokens.push({type: 'number', value: found});
            i += found.length;
        } else if ((found = at(word, i))) {
            const upper = found.toUpperCase();
            tokens.push(CONDITION_WORDS.includes(upper) ? {type: 'keyword', value: upper} : {type: 'name', value: found});
            i += found.length;
        } else if ((found = at(sign, i))) {
            tokens.push({type: 'sign', value: found});
            i += found.length;
        } else {
            throw new RaError('condition', ch);
        }
    }
    let depth = 0;
    tokens.forEach((token, index) => {
        if (token.value === '(' && token.type === 'sign') {
            depth++;
            // Functions are not part of the algebra.
            if (tokens[index - 1]?.type === 'name') {
                throw new RaError('condition', `${tokens[index - 1].value}(`);
            }
        } else if (token.value === ')' && token.type === 'sign' && --depth < 0) {
            throw new RaError('condition', ')');
        }
    });
    if (depth || !tokens.length) {
        throw new RaError('condition', text);
    }
    return tokens;
};

/**
 * Find the one attribute meant by a name, which may be qualified by a relation.
 *
 * @param {Array<Object>} attrs Attributes {name, quals, col}
 * @param {string} reference Name or Relation.name
 * @returns {Object} Attribute
 */
const findAttribute = (attrs, reference) => {
    const parts = reference.split('.');
    const name = lower(parts.pop());
    const qualifier = parts.length ? lower(parts[0]) : null;
    const found = attrs.filter((a) => lower(a.name) === name
        && (qualifier === null || a.quals.some((q) => lower(q) === qualifier)));
    if (found.length !== 1) {
        throw new RaError(found.length ? 'ambiguous' : 'unknownattr', reference);
    }
    return found[0];
};

const conditionSql = (text, attrs) => lexCondition(text).map((token) => {
    if (token.type === 'name') {
        return findAttribute(attrs, token.value).col;
    }
    return token.type === 'text' ? quoteText(token.value) : token.value;
}).join(' ');

const splitList = (text) => text.split(',').map((part) => part.trim()).filter(Boolean);

/**
 * Apply ρ: S, S(a, b) or a -> b, c -> d.
 *
 * @param {string} arg Argument of ρ
 * @param {Array<Object>} attrs Attributes of the operand
 * @returns {Array<Object>} Renamed attributes
 */
const renamed = (arg, attrs) => {
    const plain = new RegExp(`^${NAME}$`, 'u');
    const full = new RegExp(`^(${NAME})\\s*(?:\\((.*)\\))?$`, 'su').exec(arg);
    if (full) {
        const names = full[2] === undefined ? attrs.map((a) => a.name) : splitList(full[2]);
        if (names.length !== attrs.length || !names.every((n) => plain.test(n))) {
            throw new RaError('rename', arg);
        }
        return attrs.map((a, i) => ({name: names[i], quals: [full[1]], col: a.col}));
    }
    const result = attrs.slice();
    for (const pair of splitList(arg)) {
        const sides = pair.split(/->|→/).map((s) => s.trim());
        if (sides.length !== 2 || !plain.test(sides[1])) {
            throw new RaError('rename', pair);
        }
        const old = findAttribute(attrs, sides[0]);
        const index = attrs.indexOf(old);
        result[index] = {name: sides[1], quals: old.quals, col: old.col};
    }
    return result;
};

const label = (tree) => {
    if (tree.op === 'relation') {
        return tree.name;
    }
    return tree.arg === null || tree.arg === undefined ? SIGN[tree.op] : `${SIGN[tree.op]}[${tree.arg}]`;
};

/**
 * Attributes and condition of a natural join.
 *
 * @param {Array<Object>} left Attributes of the left side
 * @param {Array<Object>} right Attributes of the right side
 * @returns {{attrs: Array<Object>, where: string}}
 */
const naturalJoin = (left, right) => {
    const attrs = left.slice();
    const rest = [];
    const pairs = new Map();
    for (const attr of right) {
        const same = attrs.filter((a) => lower(a.name) === lower(attr.name));
        if (same.length > 1 || (same.length && pairs.has(same[0].col))) {
            throw new RaError('ambiguous', attr.name);
        }
        if (same.length) {
            pairs.set(same[0].col, `${same[0].col} = ${attr.col}`);
            attrs[attrs.indexOf(same[0])] = {...same[0], quals: [...same[0].quals, ...attr.quals]};
        } else {
            rest.push(attr);
        }
    }
    const where = pairs.size ? ` WHERE ${[...pairs.values()].join(' AND ')}` : '';
    return {attrs: [...attrs, ...rest], where};
};

/**
 * Translate one syntax tree. Relations are sets, so duplicates never appear.
 *
 * @param {Object} expression Syntax tree
 * @param {Object<string, {name: string, columns: string[]}>} schema Relations by lower case name
 * @returns {{sql: string, columns: string[], tree: Object}} Query, names of its columns and the tree with a query per node
 */
export const translate = (expression, schema) => {
    let columns = 0;
    let aliases = 0;
    const column = () => `c${++columns}`;
    const from = (node) => `(${node.sql}) AS t${++aliases}`;
    const list = (attrs) => attrs.map((a) => a.col).join(', ');
    const distinctNames = (attrs) => {
        const seen = new Set();
        for (const attr of attrs) {
            for (const qualifier of attr.quals) {
                const key = lower(`${qualifier}.${attr.name}`);
                if (seen.has(key)) {
                    throw new RaError('duplicate', `${qualifier}.${attr.name}`);
                }
                seen.add(key);
            }
        }
        return attrs;
    };

    const divide = (left, right) => {
        const divisor = right.attrs.map((b) => {
            const found = left.attrs.filter((a) => lower(a.name) === lower(b.name));
            if (found.length !== 1) {
                throw new RaError('division', b.name);
            }
            return [found[0], b];
        });
        const attrs = left.attrs.filter((a) => !divisor.some((pair) => pair[0] === a));
        if (!attrs.length || attrs.length + divisor.length !== left.attrs.length) {
            throw new RaError('division', right.attrs.map((a) => a.name).join(', '));
        }
        // The quotient: values for which no row of the divisor is missing from the dividend.
        const outer = `t${++aliases}`;
        const inner = `t${++aliases}`;
        const probe = `t${++aliases}`;
        const match = [
            ...attrs.map((a) => `${probe}.${a.col} IS ${outer}.${a.col}`),
            ...divisor.map(([a, b]) => `${probe}.${a.col} IS ${inner}.${b.col}`),
        ].join(' AND ');
        const sql = `SELECT DISTINCT ${list(attrs)} FROM (${left.sql}) AS ${outer} WHERE NOT EXISTS (`
            + `SELECT 1 FROM (${right.sql}) AS ${inner} WHERE NOT EXISTS (`
            + `SELECT 1 FROM (${left.sql}) AS ${probe} WHERE ${match}))`;
        return {attrs, sql};
    };

    const build = (tree) => {
        const nodes = tree.children.map(build);
        const [left, right] = nodes;
        let sql;
        let attrs;
        if (tree.op === 'relation') {
            const relation = schema[lower(tree.name)];
            if (!relation) {
                throw new RaError('unknownrel', tree.name);
            }
            attrs = relation.columns.map((name) => ({name, quals: [relation.name], col: column()}));
            const select = attrs.map((a) => `${quoteName(a.name)} AS ${a.col}`).join(', ');
            sql = `SELECT DISTINCT ${select} FROM ${quoteName(relation.name)}`;
        } else if (tree.op === 'select') {
            attrs = left.attrs;
            sql = `SELECT * FROM ${from(left)} WHERE ${conditionSql(tree.arg, attrs)}`;
        } else if (tree.op === 'project') {
            attrs = splitList(tree.arg).map((reference) => findAttribute(left.attrs, reference));
            if (!attrs.length || new Set(attrs).size !== attrs.length) {
                throw new RaError('duplicate', tree.arg);
            }
            sql = `SELECT DISTINCT ${list(attrs)} FROM ${from(left)}`;
        } else if (tree.op === 'rename') {
            attrs = distinctNames(renamed(tree.arg, left.attrs));
            sql = left.sql;
        } else if (tree.op === 'times' || (tree.op === 'join' && tree.arg !== null)) {
            attrs = distinctNames([...left.attrs, ...right.attrs]);
            const where = tree.op === 'join' ? ` WHERE ${conditionSql(tree.arg, attrs)}` : '';
            sql = `SELECT * FROM ${from(left)}, ${from(right)}${where}`;
        } else if (tree.op === 'join') {
            const joined = naturalJoin(left.attrs, right.attrs);
            attrs = distinctNames(joined.attrs);
            sql = `SELECT ${list(attrs)} FROM ${from(left)}, ${from(right)}${joined.where}`;
        } else if (tree.op === 'divide') {
            ({attrs, sql} = divide(left, right));
        } else {
            if (left.attrs.length !== right.attrs.length) {
                throw new RaError('degree', `${left.attrs.length} ≠ ${right.attrs.length}`);
            }
            attrs = left.attrs;
            sql = `SELECT ${list(left.attrs)} FROM ${from(left)} ${SET_SQL[tree.op]} `
                + `SELECT ${list(right.attrs)} FROM ${from(right)}`;
        }
        if (sql.length > MAX_SQL) {
            throw new RaError('toolong');
        }
        return {label: label(tree), sql, attrs, children: nodes};
    };

    const root = build(expression);
    const count = (name) => root.attrs.filter((a) => lower(a.name) === lower(name)).length;
    const used = new Set();
    const names = root.attrs.map((a) => {
        const base = count(a.name) > 1 ? `${a.quals[0]}.${a.name}` : a.name;
        let name = base;
        for (let i = 2; used.has(lower(name)); i++) {
            name = `${base}_${i}`;
        }
        used.add(lower(name));
        return name;
    });
    const select = root.attrs.map((a, i) => `${a.col} AS ${quoteName(names[i])}`).join(', ');
    return {sql: `SELECT ${select} FROM (${root.sql}) AS result`, columns: names, tree: root};
};

/**
 * The relations (tables and views) of a database with their columns.
 *
 * @param {Object} db Database handle with exec()
 * @returns {Object<string, {name: string, columns: string[]}>}
 */
export const readSchema = (db) => {
    const schema = {};
    const names = db.exec("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'");
    for (const [name] of names[0]?.values || []) {
        try {
            const info = db.exec(`PRAGMA table_info(${quoteName(name)})`);
            schema[lower(name)] = {name, columns: (info[0]?.values || []).map((row) => row[1])};
        } catch (e) {
            // A view over a dropped table cannot be used.
            continue;
        }
    }
    return schema;
};

const countSql = (node) => `SELECT COUNT(*) FROM (${node.sql})`;

/**
 * The queries evaluate() runs for a script of expressions.
 *
 * @param {Object} db Database handle with exec()
 * @param {string} text Script
 * @returns {string[]}
 */
export const listQueries = (db, text) => {
    const schema = readSchema(db);
    const counts = (node) => [countSql(node), ...node.children.flatMap(counts)];
    return parseExpressions(text).flatMap((expression) => {
        const {sql, tree} = translate(expression, schema);
        return [sql, ...counts(tree)];
    });
};

/**
 * Evaluate a script of expressions.
 *
 * @param {Object} db Database handle with exec()
 * @param {string} text Script
 * @param {number} [maxRows=500] Maximum rows per result
 * @returns {Array<{sql: string, result: Object, tree: Object}>} Tree nodes carry their label, row count and children
 */
export const evaluate = (db, text, maxRows = 500) => {
    const schema = readSchema(db);
    return parseExpressions(text).map((expression) => {
        const {sql, columns, tree} = translate(expression, schema);
        const result = db.exec(sql, maxRows)[0] || {columns, values: [], truncated: false};
        const counted = (node) => ({
            label: node.label,
            rows: db.exec(countSql(node))[0].values[0][0],
            children: node.children.map(counted),
        });
        return {sql, result, tree: counted(tree)};
    });
};

const SQL_STOP = ['JOIN', 'INNER', 'CROSS', 'NATURAL', 'LEFT', 'RIGHT', 'FULL', 'WHERE', 'UNION', 'INTERSECT', 'EXCEPT',
    'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'WINDOW'];
const SQL_SET = {UNION: 'union', INTERSECT: 'intersect', EXCEPT: 'minus'};

/**
 * Write a simple query as a relational algebra expression.
 *
 * Covered: SELECT of columns, FROM with commas, CROSS, NATURAL and inner joins, WHERE, UNION, INTERSECT and EXCEPT.
 *
 * @param {string} sql One query
 * @returns {string} Expression
 */
export const fromSql = (sql) => {
    const tokens = [];
    const pattern = new RegExp(`\\s+|--[^\\n]*|/\\*[\\s\\S]*?\\*/|('(?:[^']|'')*')|("(?:[^"]|"")*")|(${NAME})`
        + '|(\\d+(?:\\.\\d+)?)|(<=|>=|<>|!=|\\|\\||[^\\s])', 'gu');
    for (const m of sql.matchAll(pattern)) {
        if (m[1] || m[4] || m[5]) {
            tokens.push({text: m[0], upper: m[0], word: false});
        } else if (m[2] || m[3]) {
            const text = m[2] ? m[2].slice(1, -1) : m[3];
            tokens.push({text, upper: m[3] ? text.toUpperCase() : text, word: true});
        }
    }
    while (tokens.length && tokens[tokens.length - 1].text === ';') {
        tokens.pop();
    }
    let pos = 0;
    const upper = () => tokens[pos]?.upper || '';
    const take = (word) => {
        if (upper() !== word) {
            return false;
        }
        pos++;
        return true;
    };
    const unsupported = () => new RaError('unsupported', tokens[pos]?.text || '…');
    const need = (word) => {
        if (!take(word)) {
            throw unsupported();
        }
    };
    const identifier = () => {
        if (!tokens[pos]?.word || SQL_STOP.includes(upper()) || ['ON', 'AS', 'FROM', 'SELECT'].includes(upper())) {
            throw unsupported();
        }
        return tokens[pos++].text;
    };
    const alias = () => {
        if (take('AS')) {
            return identifier();
        }
        return tokens[pos]?.word && !SQL_STOP.includes(upper()) && !['ON', 'FROM'].includes(upper()) ? identifier() : null;
    };
    const condition = () => {
        let depth = 0;
        let text = '';
        let previous = '';
        while (pos < tokens.length) {
            const word = upper();
            if (!depth && (SQL_STOP.includes(word) || word === ',' || word === ';')) {
                break;
            }
            depth += word === '(' ? 1 : 0;
            depth -= word === ')' ? 1 : 0;
            if (word === 'SELECT') {
                throw unsupported();
            }
            const signs = {AND: '∧', OR: '∨', NOT: '¬', '<>': '≠', '!=': '≠', '<=': '≤', '>=': '≥'};
            const part = signs[word] || tokens[pos].text;
            const glued = !text || part === '.' || previous === '.' || part === ')' || part === ',' || previous === '(';
            text += (glued ? '' : ' ') + part;
            previous = part;
            pos++;
        }
        try {
            lexCondition(text);
        } catch (e) {
            throw new RaError('unsupported', text);
        }
        return text;
    };
    const table = () => {
        const name = identifier();
        const other = alias();
        return other ? `ρ[${other}](${name})` : name;
    };
    const select = () => {
        need('SELECT');
        take('DISTINCT');
        const columns = [];
        const renames = [];
        if (!take('*')) {
            do {
                let reference = identifier();
                if (take('.')) {
                    reference += `.${identifier()}`;
                }
                const other = alias();
                columns.push(reference);
                if (other) {
                    renames.push(`${reference} -> ${other}`);
                }
            } while (take(','));
        }
        need('FROM');
        let source = table();
        for (;;) {
            if (take(',')) {
                source = `${source} × ${table()}`;
            } else if (take('CROSS')) {
                need('JOIN');
                source = `${source} × ${table()}`;
            } else if (take('NATURAL')) {
                take('INNER');
                need('JOIN');
                source = `${source} ⋈ ${table()}`;
            } else if (upper() === 'JOIN' || upper() === 'INNER') {
                take('INNER');
                need('JOIN');
                const right = table();
                need('ON');
                source = `${source} ⋈[${condition()}] ${right}`;
            } else {
                break;
            }
        }
        if (take('WHERE')) {
            source = `σ[${condition()}](${source})`;
        }
        if (columns.length) {
            source = `π[${columns.join(', ')}](${source})`;
        }
        return renames.length ? `ρ[${renames.join(', ')}](${source})` : source;
    };

    let result = select();
    let loose = false;
    while (SQL_SET[upper()]) {
        const op = SQL_SET[tokens[pos++].upper];
        if (upper() === 'ALL') {
            throw unsupported();
        }
        // SQL applies set operators from the left; in the algebra ∩ binds more tightly than ∪ and −.
        if (op === 'intersect' && loose) {
            result = `(${result})`;
        }
        loose = op !== 'intersect';
        result = `${result} ${SIGN[op]} ${select()}`;
    }
    if (pos < tokens.length) {
        throw unsupported();
    }
    return result;
};
