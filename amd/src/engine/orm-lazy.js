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
 * ORM view (DBLab D5): C# (EF Core style) model classes from a schema, and a small query builder which shows a LINQ
 * expression next to the SQL it stands for, with the N+1 case. Nothing is parsed or executed here.
 *
 * The schema is the one of sqlddl_sqlite.introspectDatabase: {tables: [{name, columns: [{name, type, notNull, pk,
 * fk: {table, column}|null}]}]}.
 *
 * @module     filter_dblab/engine/orm-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const CSHARP_KEYWORDS = new Set(['class', 'namespace', 'object', 'string', 'int', 'event', 'params', 'ref', 'out', 'in', 'is']);

/**
 * PascalCase of a table or column name (ucenik_skole -> UcenikSkole).
 *
 * @param {string} name Name
 * @returns {string}
 */
export const pascal = (name) => {
    const text = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj').replace(/Đ/g, 'Dj');
    const words = text.split(/[^A-Za-z0-9]+/).filter(Boolean);
    let out = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
    if (!out || /^\d/.test(out)) {
        out = 'X' + out;
    }
    return CSHARP_KEYWORDS.has(out.toLowerCase()) ? out + '_' : out;
};

/**
 * C# type of a SQL column type.
 *
 * @param {string} sqlType Declared type
 * @param {boolean} nullable Whether NULL is allowed
 * @returns {string}
 */
export const csharpType = (sqlType, nullable) => {
    const type = String(sqlType || '').toUpperCase();
    let out = 'string';
    let value = false;
    if (/BOOL/.test(type)) {
        out = 'bool';
        value = true;
    } else if (/BIGINT/.test(type)) {
        out = 'long';
        value = true;
    } else if (/INT/.test(type)) {
        out = 'int';
        value = true;
    } else if (/DEC|NUM|MONEY/.test(type)) {
        out = 'decimal';
        value = true;
    } else if (/REAL|FLOA|DOUB/.test(type)) {
        out = 'double';
        value = true;
    } else if (/DATE|TIME/.test(type)) {
        out = 'DateTime';
        value = true;
    } else if (/BLOB|BINARY/.test(type)) {
        out = 'byte[]';
    }
    return nullable && (value || out === 'string') ? out + '?' : out;
};

/**
 * Name of the reference navigation of a foreign key column (odeljenje_id -> Odeljenje).
 *
 * @param {string} column Foreign key column
 * @param {string} target Referenced table
 * @returns {string}
 */
const referenceName = (column, target) => {
    const stripped = String(column).replace(/(_?id|_?sifra)$/i, '');
    return pascal(stripped && stripped.toLowerCase() !== String(column).toLowerCase() ? stripped : target);
};

/**
 * Describe the entities: properties, reference and collection navigations.
 *
 * @param {Object} schema Introspected schema
 * @returns {Array<Object>}
 */
export const describeModel = (schema) => {
    const entities = (schema.tables || []).map((table) => ({
        table: table.name,
        className: pascal(table.name),
        props: table.columns.map((column) => ({
            column: column.name,
            name: pascal(column.name),
            type: csharpType(column.type, !column.notNull && !column.pk),
            key: column.pk,
            required: column.notNull && !column.pk && /string|byte/.test(csharpType(column.type, false)),
            fk: column.fk,
        })),
        references: [],
        collections: [],
    }));
    const byTable = new Map(entities.map((entity) => [entity.table.toLowerCase(), entity]));
    for (const entity of entities) {
        for (const prop of entity.props.filter((p) => p.fk)) {
            const target = byTable.get(String(prop.fk.table).toLowerCase());
            if (!target) {
                continue;
            }
            const name = referenceName(prop.column, target.table);
            entity.references.push({name, target: target.className, foreignKey: prop.name, column: prop.column,
                table: target.table});
            target.collections.push({name: entity.className, target: entity.className, foreignKey: prop.name,
                table: entity.table, column: prop.column});
        }
    }
    return entities;
};

/**
 * C# source of the model classes.
 *
 * @param {Object} schema Introspected schema
 * @returns {string}
 */
export const generateClasses = (schema) => {
    const out = [];
    for (const entity of describeModel(schema)) {
        const lines = [];
        if (entity.className.toLowerCase() !== entity.table.toLowerCase()) {
            lines.push(`[Table("${entity.table}")]`);
        }
        lines.push(`public class ${entity.className}`, '{');
        for (const prop of entity.props) {
            const notes = [];
            if (prop.key) {
                notes.push('Key');
            }
            if (prop.required) {
                notes.push('Required');
            }
            if (prop.name.toLowerCase() !== prop.column.toLowerCase()) {
                notes.push(`Column("${prop.column}")`);
            }
            if (notes.length) {
                lines.push(`    [${notes.join(', ')}]`);
            }
            lines.push(`    public ${prop.type} ${prop.name} { get; set; }`);
        }
        for (const ref of entity.references) {
            lines.push('', `    [ForeignKey("${ref.foreignKey}")]`, `    public ${ref.target} ${ref.name} { get; set; }`);
        }
        for (const col of entity.collections) {
            lines.push('', `    public ICollection<${col.target}> ${col.name} { get; set; } = new List<${col.target}>();`);
        }
        lines.push('}');
        out.push(lines.join('\n'));
    }
    return out.join('\n\n');
};

const OPERATORS = {'=': '==', '<>': '!=', '!=': '!=', '<': '<', '<=': '<=', '>': '>', '>=': '>='};

const sqlQuote = (name) => `"${String(name).replace(/"/g, '""')}"`;

const literal = (value, numeric) => (numeric ? String(Number(value)) : `'${String(value).replace(/'/g, "''")}'`);

const csLiteral = (value, numeric) => (numeric ? String(Number(value)) : `"${String(value).replace(/(["\\])/g, '\\$1')}"`);

/**
 * LINQ and SQL conditions of a query.
 *
 * @param {Object} entity Entity of describeModel
 * @param {Array<{column: string, op: string, value: string}>} conditions Conditions
 * @returns {{wheres: string[], sqlWheres: string[], error: string}}
 */
const buildWhere = (entity, conditions) => {
    const wheres = [];
    const sqlWheres = [];
    for (const cond of conditions) {
        const prop = entity.props.find((p) => p.column === cond.column);
        if (!prop || !(cond.op in OPERATORS || cond.op === 'LIKE')) {
            return {wheres, sqlWheres, error: 'condition'};
        }
        const numeric = !/string|byte/.test(prop.type);
        if (numeric && !Number.isFinite(Number(cond.value))) {
            return {wheres, sqlWheres, error: 'value'};
        }
        if (cond.op === 'LIKE') {
            const text = String(cond.value);
            const start = text.startsWith('%');
            const end = text.endsWith('%');
            const method = {'11': 'Contains', '10': 'EndsWith', '01': 'StartsWith', '00': 'Equals'}[`${+start}${+end}`];
            wheres.push(`x.${prop.name}.${method}(${csLiteral(text.replace(/^%|%$/g, ''), false)})`);
        } else {
            wheres.push(`x.${prop.name} ${OPERATORS[cond.op]} ${csLiteral(cond.value, numeric)}`);
        }
        sqlWheres.push(`${sqlQuote(entity.table)}.${sqlQuote(prop.column)} ${cond.op} ${literal(cond.value, numeric)}`);
    }
    return {wheres, sqlWheres, error: ''};
};

/**
 * LINQ and SQL ordering of a query.
 *
 * @param {Object} entity Entity of describeModel
 * @param {Array<{column: string, desc?: boolean}>} sorts Sort keys
 * @returns {{orders: string[], sqlOrders: string[], error: string}}
 */
const buildOrder = (entity, sorts) => {
    const orders = [];
    const sqlOrders = [];
    for (const [index, order] of sorts.entries()) {
        const prop = entity.props.find((p) => p.column === order.column);
        if (!prop) {
            return {orders, sqlOrders, error: 'order'};
        }
        const method = (index === 0 ? 'OrderBy' : 'ThenBy') + (order.desc ? 'Descending' : '');
        orders.push(`.${method}(x => x.${prop.name})`);
        sqlOrders.push(`${sqlQuote(entity.table)}.${sqlQuote(prop.column)}${order.desc ? ' DESC' : ''}`);
    }
    return {orders, sqlOrders, error: ''};
};

/**
 * Build the LINQ expression and the SQL of a query.
 *
 * @param {Object} schema Introspected schema
 * @param {{table: string, where?: Array<{column: string, op: string, value: string}>,
 *     orderBy?: Array<{column: string, desc?: boolean}>, include?: string[]}} query Query description
 * @returns {{linq: string, sql: string, queries: string[], nPlusOne: string[], error: string}}
 */
export const buildQuery = (schema, query) => {
    const empty = {linq: '', sql: '', queries: [], nPlusOne: [], error: ''};
    const entities = describeModel(schema);
    const entity = entities.find((e) => e.table === query.table);
    if (!entity) {
        return {...empty, error: 'table'};
    }
    const where = buildWhere(entity, query.where || []);
    if (where.error) {
        return {...empty, error: where.error};
    }
    const {wheres, sqlWheres} = where;
    const includes = [];
    for (const name of query.include || []) {
        const ref = entity.references.find((r) => r.name === name);
        const col = entity.collections.find((c) => c.name === name);
        if (!ref && !col) {
            return {...empty, error: 'include'};
        }
        includes.push(ref || col);
    }
    const ordering = buildOrder(entity, query.orderBy || []);
    if (ordering.error) {
        return {...empty, error: ordering.error};
    }
    const {orders, sqlOrders} = ordering;
    let linq = `db.${entity.className}`;
    for (const inc of includes) {
        linq += `\n    .Include(x => x.${inc.name})`;
    }
    if (wheres.length) {
        linq += `\n    .Where(x => ${wheres.join(' && ')})`;
    }
    linq += orders.map((text) => `\n    ${text}`).join('') + '\n    .ToList();';
    const whereSql = sqlWheres.length ? `\nWHERE ${sqlWheres.join(' AND ')}` : '';
    const orderSql = sqlOrders.length ? `\nORDER BY ${sqlOrders.join(', ')}` : '';
    const fromSql = `FROM ${sqlQuote(entity.table)}`;
    const joins = includes.map((inc) => {
        const target = sqlQuote(inc.table);
        return inc.foreignKey && entity.references.includes(inc)
            ? `\nLEFT JOIN ${target} ON ${sqlQuote(entity.table)}.${sqlQuote(inc.column)} = ${target}.${sqlQuote(
                targetKey(schema, inc.table))}`
            : `\nLEFT JOIN ${target} ON ${target}.${sqlQuote(inc.column)} = ${sqlQuote(entity.table)}.${sqlQuote(
                keyOf(entity))}`;
    }).join('');
    const sql = `SELECT *\n${fromSql}${joins}${whereSql}${orderSql};`;
    // Without Include the navigation is read one row at a time (lazy loading): 1 query plus one per row.
    const lazy = (query.lazy || []).map((name) => entity.references.find((r) => r.name === name)
        || entity.collections.find((c) => c.name === name)).filter(Boolean);
    const queries = [`SELECT *\n${fromSql}${whereSql}${orderSql};`];
    const nPlusOne = [];
    for (const nav of lazy) {
        const isRef = entity.references.includes(nav);
        nPlusOne.push(isRef
            ? `SELECT * FROM ${sqlQuote(nav.table)} WHERE ${sqlQuote(targetKey(schema, nav.table))} = @${nav.column};`
                + ' -- once per row'
            : `SELECT * FROM ${sqlQuote(nav.table)} WHERE ${sqlQuote(nav.column)} = @${keyOf(entity)}; -- once per row`);
    }
    return {linq, sql, queries, nPlusOne, error: ''};
};

const keyOf = (entity) => (entity.props.find((p) => p.key) || entity.props[0]).column;

const targetKey = (schema, tableName) => {
    const table = (schema.tables || []).find((t) => t.name === tableName);
    return (table.columns.find((c) => c.pk) || table.columns[0]).name;
};
