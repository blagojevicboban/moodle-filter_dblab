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
 * Reader of the graph language (a subset of Cypher): tokens and the parser of the clauses, patterns and expressions.
 *
 * @module     filter_dblab/engine/nosql/cypher_parse-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NosqlError} from './mongo_parse-lazy';

const MAX_HOPS = 8;
const CLAUSE_WORDS = ['MATCH', 'OPTIONAL', 'WHERE', 'CREATE', 'MERGE', 'SET', 'DELETE', 'DETACH', 'REMOVE', 'WITH', 'UNWIND',
    'RETURN', 'ORDER', 'SKIP', 'LIMIT'];
const UPDATES = ['RETURN', 'CREATE', 'MERGE', 'SET', 'DELETE', 'REMOVE'];

const fail = (msg) => new NosqlError(msg);

const readString = (src, start) => {
    const quote = src[start];
    let i = start + 1;
    let s = '';
    while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\' && i + 1 < src.length) {
            i++;
            s += {n: '\n', t: '\t'}[src[i]] ?? src[i];
        } else {
            s += src[i];
        }
        i++;
    }
    if (i >= src.length) {
        throw fail('SyntaxError: the string is not closed');
    }
    return [s, i + 1];
};

/**
 * Cut the text into tokens: names, numbers, strings and punctuation.
 *
 * @param {string} src The text
 * @returns {Array<{t: string, v: *, quoted?: boolean}>}
 */
export const tokenize = (src) => {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (/\s/.test(c)) {
            i++;
        } else if (c === '/' && src[i + 1] === '/') {
            while (i < src.length && src[i] !== '\n') {
                i++;
            }
        } else if (c === "'" || c === '"') {
            const [s, end] = readString(src, i);
            tokens.push({t: 'str', v: s});
            i = end;
        } else if (/\d/.test(c)) {
            const m = /^\d+(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i));
            tokens.push({t: 'num', v: Number(m[0])});
            i += m[0].length;
        } else if (/[A-Za-z_]/.test(c)) {
            const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
            tokens.push({t: 'id', v: m[0]});
            i += m[0].length;
        } else if (c === '`') {
            const end = src.indexOf('`', i + 1);
            if (end < 0) {
                throw fail('SyntaxError: the name in backticks is not closed');
            }
            tokens.push({t: 'id', v: src.slice(i + 1, end), quoted: true});
            i = end + 1;
        } else {
            const two = src.slice(i, i + 2);
            if (['<=', '>=', '<>', '..', '+=', '=~', '!='].includes(two)) {
                tokens.push({t: 'p', v: two === '!=' ? '<>' : two});
                i += 2;
            } else if ('()[]{}:,.-<>=+*/%|;'.includes(c)) {
                tokens.push({t: 'p', v: c});
                i++;
            } else {
                throw fail(`SyntaxError: unexpected character "${c}"`);
            }
        }
    }
    return tokens;
};

/** Parser of one statement. */
export class Parser {
    /**
     * @param {Array} tokens The tokens of one statement
     */
    constructor(tokens) {
        this.tokens = tokens;
        this.i = 0;
    }

    peek(k = 0) {
        return this.tokens[this.i + k];
    }

    next() {
        return this.tokens[this.i++];
    }

    isP(v, k = 0) {
        const t = this.peek(k);
        return t !== undefined && t.t === 'p' && t.v === v;
    }

    isKw(word, k = 0) {
        const t = this.peek(k);
        return t !== undefined && t.t === 'id' && !t.quoted && t.v.toUpperCase() === word;
    }

    acceptP(v) {
        if (this.isP(v)) {
            this.i++;
            return true;
        }
        return false;
    }

    acceptKw(word) {
        if (this.isKw(word)) {
            this.i++;
            return true;
        }
        return false;
    }

    expectP(v) {
        if (!this.acceptP(v)) {
            throw this.error(`"${v}"`);
        }
    }

    expectKw(word) {
        if (!this.acceptKw(word)) {
            throw this.error(word);
        }
    }

    error(wanted) {
        const t = this.peek();
        return fail(`SyntaxError: expected ${wanted}, found ${t ? `"${t.v}"` : 'the end of the statement'}`);
    }

    name() {
        const t = this.peek();
        if (!t || t.t !== 'id') {
            throw this.error('a name');
        }
        this.i++;
        return t.v;
    }

    parseQuery() {
        const clauses = [];
        while (this.peek()) {
            clauses.push(this.clause());
        }
        if (!clauses.length) {
            throw fail('SyntaxError: the statement is empty');
        }
        if (!UPDATES.includes(clauses[clauses.length - 1].kind)) {
            throw fail('SyntaxError: a query must end with RETURN or with an update clause (CREATE, MERGE, SET, DELETE, REMOVE)');
        }
        return clauses;
    }

    clause() {
        const t = this.peek();
        const word = t.t === 'id' && !t.quoted ? t.v.toUpperCase() : '';
        if (!CLAUSE_WORDS.includes(word)) {
            throw fail(`SyntaxError: unexpected "${t.v}"; a clause starts with MATCH, CREATE, RETURN, ...`);
        }
        this.next();
        switch (word) {
            case 'OPTIONAL':
                this.expectKw('MATCH');
                return this.matchClause(true);
            case 'MATCH':
                return this.matchClause(false);
            case 'CREATE':
                return {kind: 'CREATE', patterns: this.listOf(() => this.pattern())};
            case 'MERGE':
                return {kind: 'MERGE', pattern: this.pattern()};
            case 'SET':
                return {kind: 'SET', items: this.listOf(() => this.setItem())};
            case 'REMOVE':
                return {kind: 'REMOVE', items: this.listOf(() => this.removeItem())};
            case 'DETACH':
                this.expectKw('DELETE');
                return {kind: 'DELETE', detach: true, exprs: this.listOf(() => this.expr())};
            case 'DELETE':
                return {kind: 'DELETE', detach: false, exprs: this.listOf(() => this.expr())};
            case 'UNWIND': {
                const e = this.expr();
                this.expectKw('AS');
                return {kind: 'UNWIND', e, as: this.name()};
            }
            case 'WITH':
            case 'RETURN':
                return this.projection(word);
            default:
                throw fail(`SyntaxError: ${word} must follow MATCH or WITH or RETURN`);
        }
    }

    matchClause(optional) {
        const patterns = this.listOf(() => this.matchPatternItem());
        const where = this.acceptKw('WHERE') ? this.expr() : null;
        return {kind: 'MATCH', optional, patterns, where};
    }

    matchPatternItem() {
        let pathAlias = null;
        if (this.peek() && this.peek().t === 'id' && this.isP('=', 1)) {
            pathAlias = this.name();
            this.expectP('=');
        }
        let shortest = null;
        if (this.acceptKw('SHORTESTPATH')) {
            shortest = 'one';
        } else if (this.acceptKw('ALLSHORTESTPATHS')) {
            shortest = 'all';
        }
        if (shortest) {
            this.expectP('(');
            const pat = this.pattern();
            this.expectP(')');
            if (pat.rels.length !== 1) {
                throw fail('SyntaxError: shortestPath() requires a single relationship pattern');
            }
            return {...pat, pathAlias, shortest};
        }
        const pat = this.pattern();
        return pathAlias ? {...pat, pathAlias} : pat;
    }

    listOf(fn) {
        const out = [fn()];
        while (this.acceptP(',')) {
            out.push(fn());
        }
        return out;
    }

    setItem() {
        const target = this.name();
        if (this.acceptP(':')) {
            return {kind: 'label', alias: target, label: this.name()};
        }
        if (this.acceptP('+=')) {
            return {kind: 'merge', alias: target, e: this.expr()};
        }
        if (this.acceptP('.')) {
            const key = this.name();
            this.expectP('=');
            return {kind: 'prop', alias: target, key, e: this.expr()};
        }
        throw this.error('"." or ":" after the variable');
    }

    removeItem() {
        const target = this.name();
        if (this.acceptP(':')) {
            return {kind: 'label', alias: target, label: this.name()};
        }
        this.expectP('.');
        return {kind: 'prop', alias: target, key: this.name()};
    }

    projection(word) {
        const distinct = this.acceptKw('DISTINCT');
        const items = [];
        const star = this.acceptP('*');
        if (!star || this.acceptP(',')) {
            items.push(...this.listOf(() => this.projItem()));
        }
        const out = {kind: word, distinct, star, items, order: [], skip: null, limit: null, where: null};
        if (this.acceptKw('ORDER')) {
            this.expectKw('BY');
            out.order = this.listOf(() => {
                const e = this.expr();
                const desc = this.acceptKw('DESC') || this.acceptKw('DESCENDING');
                if (!desc && !this.acceptKw('ASC')) {
                    this.acceptKw('ASCENDING');
                }
                return {e, desc};
            });
        }
        if (this.acceptKw('SKIP')) {
            out.skip = this.expr();
        }
        if (this.acceptKw('LIMIT')) {
            out.limit = this.expr();
        }
        if (word === 'WITH' && this.acceptKw('WHERE')) {
            out.where = this.expr();
        }
        return out;
    }

    projItem() {
        const start = this.i;
        const e = this.expr();
        const alias = this.acceptKw('AS') ? this.name() : null;
        const text = this.tokens.slice(start, this.i).map((t) => (t.t === 'str' ? `"${t.v}"` : String(t.v))).join('');
        return {e, alias, text};
    }

    pattern() {
        const nodes = [this.nodePattern()];
        const rels = [];
        while (this.isP('-') || this.isP('<')) {
            rels.push(this.relPattern());
            nodes.push(this.nodePattern());
        }
        return {nodes, rels};
    }

    nodePattern() {
        this.expectP('(');
        const node = {alias: null, labels: [], props: null};
        if (this.peek() && this.peek().t === 'id') {
            node.alias = this.name();
        }
        while (this.acceptP(':')) {
            node.labels.push(this.name());
        }
        if (this.isP('{')) {
            node.props = this.mapLiteral();
        }
        this.expectP(')');
        return node;
    }

    relPattern() {
        const left = this.acceptP('<');
        this.expectP('-');
        const rel = {alias: null, types: [], props: null, min: 1, max: 1, dir: 'both', varLength: false};
        if (this.acceptP('[')) {
            this.relBody(rel);
            this.expectP(']');
        }
        this.expectP('-');
        const right = this.acceptP('>');
        if (left && right) {
            throw fail('SyntaxError: a relationship cannot point both ways (<-...->)');
        }
        if (left) {
            rel.dir = 'in';
        } else if (right) {
            rel.dir = 'out';
        }
        return rel;
    }

    relBody(rel) {
        if (this.peek() && this.peek().t === 'id') {
            rel.alias = this.name();
        }
        if (this.acceptP(':')) {
            rel.types.push(this.name());
            while (this.acceptP('|')) {
                this.acceptP(':');
                rel.types.push(this.name());
            }
        }
        if (this.acceptP('*')) {
            rel.varLength = true;
            rel.min = 1;
            rel.max = MAX_HOPS;
            if (this.peek() && this.peek().t === 'num') {
                rel.min = this.next().v;
                rel.max = this.isP('..') ? MAX_HOPS : rel.min;
            }
            if (this.acceptP('..')) {
                rel.max = this.peek() && this.peek().t === 'num' ? this.next().v : MAX_HOPS;
            }
            rel.max = Math.min(rel.max, MAX_HOPS);
        }
        if (this.isP('{')) {
            rel.props = this.mapLiteral();
        }
    }

    mapLiteral() {
        this.expectP('{');
        const entries = [];
        while (!this.isP('}')) {
            const key = this.name();
            this.expectP(':');
            entries.push([key, this.expr()]);
            if (!this.acceptP(',') && !this.isP('}')) {
                throw this.error('"," or "}"');
            }
        }
        this.expectP('}');
        return {t: 'map', entries};
    }

    expr() {
        return this.binary(['OR'], () => this.binary(['XOR'], () => this.binary(['AND'], () => this.notExpr())));
    }

    binary(words, operand) {
        let l = operand();
        while (words.some((w) => this.isKw(w))) {
            const op = this.next().v.toUpperCase();
            l = {t: 'bin', op, l, r: operand()};
        }
        return l;
    }

    notExpr() {
        return this.acceptKw('NOT') ? {t: 'not', e: this.notExpr()} : this.cmpExpr();
    }

    cmpExpr() {
        let l = this.addExpr();
        for (;;) {
            const t = this.peek();
            if (t && t.t === 'p' && ['=', '<>', '<', '>', '<=', '>=', '=~'].includes(t.v)) {
                this.i++;
                l = {t: 'bin', op: t.v, l, r: this.addExpr()};
            } else if (this.acceptKw('IN')) {
                l = {t: 'bin', op: 'IN', l, r: this.addExpr()};
            } else if (this.isKw('STARTS') || this.isKw('ENDS')) {
                const op = this.next().v.toUpperCase();
                this.expectKw('WITH');
                l = {t: 'bin', op, l, r: this.addExpr()};
            } else if (this.acceptKw('CONTAINS')) {
                l = {t: 'bin', op: 'CONTAINS', l, r: this.addExpr()};
            } else if (this.acceptKw('IS')) {
                const neg = this.acceptKw('NOT');
                this.expectKw('NULL');
                l = {t: 'isnull', e: l, neg};
            } else {
                return l;
            }
        }
    }

    addExpr() {
        let l = this.mulExpr();
        while (this.isP('+') || this.isP('-')) {
            const op = this.next().v;
            l = {t: 'bin', op, l, r: this.mulExpr()};
        }
        return l;
    }

    mulExpr() {
        let l = this.unaryExpr();
        while (this.isP('*') || this.isP('/') || this.isP('%')) {
            const op = this.next().v;
            l = {t: 'bin', op, l, r: this.unaryExpr()};
        }
        return l;
    }

    unaryExpr() {
        return this.acceptP('-') ? {t: 'neg', e: this.unaryExpr()} : this.postfix();
    }

    postfix() {
        let e = this.primary();
        for (;;) {
            if (this.isP('.') && !this.isP('.', 1)) {
                this.i++;
                e = {t: 'prop', e, k: this.name()};
            } else if (this.acceptP('[')) {
                const idx = this.expr();
                this.expectP(']');
                e = {t: 'idx', e, i: idx};
            } else {
                return e;
            }
        }
    }

    primary() {
        const t = this.peek();
        if (!t) {
            throw this.error('an expression');
        }
        if (t.t === 'num' || t.t === 'str') {
            this.i++;
            return {t: 'lit', v: t.v};
        }
        if (t.t === 'p') {
            return this.bracketed(t);
        }
        const word = t.quoted ? '' : t.v.toUpperCase();
        if (['TRUE', 'FALSE', 'NULL'].includes(word)) {
            this.i++;
            return {t: 'lit', v: word === 'NULL' ? null : word === 'TRUE'};
        }
        if (word === 'CASE') {
            return this.caseExpr();
        }
        this.i++;
        if (!this.acceptP('(')) {
            return {t: 'var', n: t.v};
        }
        const fn = {t: 'fn', n: t.v.toLowerCase(), args: [], distinct: false, star: false};
        if (this.acceptP('*')) {
            fn.star = true;
        } else if (!this.isP(')')) {
            fn.distinct = this.acceptKw('DISTINCT');
            fn.args = this.listOf(() => this.expr());
        }
        this.expectP(')');
        return fn;
    }

    bracketed(t) {
        if (t.v === '(') {
            this.i++;
            const e = this.expr();
            this.expectP(')');
            return e;
        }
        if (t.v === '[') {
            this.i++;
            const items = [];
            while (!this.isP(']')) {
                items.push(this.expr());
                if (!this.acceptP(',') && !this.isP(']')) {
                    throw this.error('"," or "]"');
                }
            }
            this.i++;
            return {t: 'list', items};
        }
        if (t.v === '{') {
            return this.mapLiteral();
        }
        throw this.error('an expression');
    }

    caseExpr() {
        this.i++;
        const subject = this.isKw('WHEN') ? null : this.expr();
        const whens = [];
        while (this.acceptKw('WHEN')) {
            const cond = this.expr();
            this.expectKw('THEN');
            whens.push({cond, then: this.expr()});
        }
        const other = this.acceptKw('ELSE') ? this.expr() : {t: 'lit', v: null};
        this.expectKw('END');
        return {t: 'case', subject, whens, other};
    }
}
