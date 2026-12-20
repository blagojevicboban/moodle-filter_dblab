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
 * Conceptual (Chen) ER model, format "er-v1": checking, and the translation to the relational model (DBLab D3).
 *
 * A model is a plain object:
 *
 *     {schema: 'er-v1',
 *      entities: [{id, name, weak?, identifiedBy?, attributes: [Attribute]}],
 *      relationships: [{id, name, identifying?, ends: [{entity, card: '1'|'N', total?, role?}], attributes: [Attribute]}],
 *      generalizations: [{parent, children: [id], disjoint?, total?}]}
 *
 * An attribute is {name, type?, key?, multi?, derived?, components?: [{name, type?}]}. A weak entity names its
 * identifying relationship in identifiedBy; its key attributes are the partial key. On the end of a relationship card is
 * the largest number of instances of that entity for one instance of the other ends ("1" or "N"), and total says that
 * every instance of the entity takes part (mandatory participation).
 *
 * @module     filter_dblab/engine/er_model-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const SCHEMA = 'er-v1';

/** Ways to translate a generalization. */
export const GENERALIZATION_MODES = ['children', 'single', 'concrete'];

const DIACRITICS = {'č': 'c', 'ć': 'c', 'š': 's', 'ž': 'z', 'đ': 'dj', 'Č': 'C', 'Ć': 'C', 'Š': 'S', 'Ž': 'Z', 'Đ': 'Dj'};

/**
 * A name as an SQL identifier: without diacritics and spaces, letters, digits and underscores.
 *
 * @param {string} name
 * @returns {string}
 */
export const identifier = (name) => {
    let text = String(name ?? '').trim().replace(/[čćšžđČĆŠŽĐ]/g, (c) => DIACRITICS[c]);
    text = text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
    if (text === '' || /^[0-9]/.test(text)) {
        text = `x${text}`;
    }
    return text.toLowerCase();
};

/**
 * Compare two names the way a grader does: without case, diacritics and the separators.
 *
 * @param {string} name
 * @returns {string}
 */
export const normalizeName = (name) => identifier(name).replace(/_/g, '');

const error = (code, detail = '') => ({code, detail});

const isKey = (attribute) => attribute.key && !attribute.multi && !attribute.derived;
const isPlain = (attribute) => !attribute.multi && !attribute.derived;

const checkEntities = (model) => {
    const problems = [];
    const ids = new Set();
    const names = new Set();
    for (const entity of model.entities) {
        if (!entity.id || ids.has(entity.id)) {
            problems.push(error('duplicateid', entity.id));
        }
        ids.add(entity.id);
        const name = identifier(entity.name);
        if (!entity.name || names.has(name)) {
            problems.push(error('duplicatename', entity.name));
        }
        names.add(name);
    }
    return problems;
};

const checkKeys = (model, byId) => {
    const problems = [];
    // A specialization takes the key of its parent.
    const children = new Set((model.generalizations || []).flatMap((g) => g.children || []));
    for (const entity of model.entities) {
        if (!children.has(entity.id) && !(entity.attributes || []).some(isKey)) {
            problems.push(error('nokey', entity.name));
        }
        const owner = (model.relationships || []).find((relationship) => relationship.id === entity.identifiedBy);
        const ends = owner ? owner.ends || [] : [];
        if (entity.weak && !(ends.some((end) => end.entity === entity.id)
            && ends.some((end) => end.entity !== entity.id && byId.has(end.entity)))) {
            problems.push(error('noowner', entity.name));
        }
    }
    return problems;
};

const checkLinks = (model, byId) => {
    const problems = [];
    for (const relationship of model.relationships || []) {
        const ends = relationship.ends || [];
        if (ends.length < 2 || ends.some((end) => !byId.has(end.entity) || !['1', 'N'].includes(end.card))) {
            problems.push(error('relationship', relationship.name));
        }
    }
    for (const generalization of model.generalizations || []) {
        const children = generalization.children || [];
        if (!byId.has(generalization.parent) || !children.length
            || children.some((id) => !byId.has(id) || id === generalization.parent)) {
            problems.push(error('generalization', generalization.parent));
        }
    }
    return problems;
};

/**
 * Check a model. Problems are listed, the model is not changed.
 *
 * @param {Object} model
 * @returns {Array<{code: string, detail: string}>} no entry when the model can be translated
 */
export const checkModel = (model) => {
    if (!model || model.schema !== SCHEMA || !Array.isArray(model.entities)) {
        return [error('schema')];
    }
    const byId = new Map(model.entities.map((entity) => [entity.id, entity]));
    return [...checkEntities(model), ...checkKeys(model, byId), ...checkLinks(model, byId)];
};

const column = (name, type, flags = {}) => ({
    name, type: type || 'TEXT', notNull: Boolean(flags.notNull), unique: Boolean(flags.unique),
});

const addColumn = (table, col) => {
    const existing = table.columns.find((c) => c.name === col.name);
    if (existing) {
        return existing;
    }
    table.columns.push(col);
    return col;
};

// The columns of an attribute: a composite attribute is spread into its components.
const attributeColumns = (attribute) => {
    const base = identifier(attribute.name);
    if (Array.isArray(attribute.components) && attribute.components.length) {
        return attribute.components.map((component) => ({name: `${base}_${identifier(component.name)}`, type: component.type}));
    }
    return [{name: base, type: attribute.type}];
};

/**
 * The state of one translation.
 *
 * @param {Object} model
 * @param {string} mode Way to translate generalizations
 * @returns {Object}
 */
const context = (model, mode) => {
    const ctx = {model, mode, notes: [], tables: new Map(), keyCache: new Map(), childOf: new Map(), absorbed: new Set(),
        byId: new Map(model.entities.map((entity) => [entity.id, entity]))};
    for (const generalization of model.generalizations || []) {
        for (const id of generalization.children) {
            ctx.childOf.set(id, generalization);
            if (mode === 'single') {
                ctx.absorbed.add(id);
            }
        }
    }
    return ctx;
};

const tableName = (entity) => identifier(entity.name);

const addTable = (ctx, name) => {
    const table = {name, columns: [], primaryKey: [], foreignKeys: [], uniques: []};
    ctx.tables.set(name, table);
    return table;
};

// The table of an entity, also for children absorbed in the table of the parent.
const tableFor = (ctx, entity) => {
    if (ctx.absorbed.has(entity.id)) {
        return ctx.tables.get(tableName(ctx.byId.get(ctx.childOf.get(entity.id).parent)));
    }
    return ctx.tables.get(tableName(entity));
};

const ownerOf = (ctx, entity) => {
    const relationship = (ctx.model.relationships || []).find((r) => r.id === entity.identifiedBy);
    return ctx.byId.get(relationship.ends.find((end) => end.entity !== entity.id).entity);
};

// The primary key of an entity as columns {name, type}: a weak entity takes the key of its owner first, a child of a
// generalization without a key of its own the key of the parent.
const keyOf = (ctx, entity) => {
    if (ctx.keyCache.has(entity.id)) {
        return ctx.keyCache.get(entity.id);
    }
    const own = (entity.attributes || []).filter(isKey).flatMap(attributeColumns);
    let key = own;
    if (entity.weak) {
        const owner = ownerOf(ctx, entity);
        key = [...keyOf(ctx, owner).map((c) => ({...c, name: `${tableName(owner)}_${c.name}`})), ...own];
    } else if (!own.length && ctx.childOf.has(entity.id)) {
        key = keyOf(ctx, ctx.byId.get(ctx.childOf.get(entity.id).parent));
    }
    ctx.keyCache.set(entity.id, key);
    return key;
};

// A foreign key from the table to the entity: the columns are named after the role or the entity.
const addForeignKey = (ctx, table, target, role, flags) => {
    const targetKey = keyOf(ctx, target);
    const prefix = role ? identifier(role) : tableName(target);
    const names = targetKey.map((c) => {
        const own = c.name.startsWith(`${tableName(target)}_`) ? c.name.slice(tableName(target).length + 1) : c.name;
        return `${prefix}_${own}`;
    });
    names.forEach((name, i) => addColumn(table, column(name, targetKey[i].type, flags)));
    table.foreignKeys.push({columns: names, table: tableFor(ctx, target).name, references: targetKey.map((c) => c.name)});
    return names;
};

const addPlainColumns = (ctx, table, entity) => {
    for (const attribute of entity.attributes || []) {
        if (attribute.derived) {
            ctx.notes.push(`derived:${entity.name}.${attribute.name}`);
        } else if (!attribute.multi) {
            attributeColumns(attribute).forEach((c) => addColumn(table, column(c.name, c.type, {notNull: Boolean(attribute.key)})));
        }
    }
};

// The key columns that a table takes from another entity (the owner of a weak entity, the parent of a child).
const addInheritedKey = (ctx, table, source, prefix) => {
    const key = keyOf(ctx, source);
    const names = key.map((c) => `${prefix}${c.name}`);
    key.forEach((c, i) => addColumn(table, column(names[i], c.type, {notNull: true})));
    table.foreignKeys.push({columns: names, table: tableName(source), references: key.map((c) => c.name)});
};

// The children of a 'single' generalization: the column which tells the kind and the attributes of every child.
const addSingleTable = (ctx, table, entity) => {
    for (const generalization of ctx.model.generalizations || []) {
        if (generalization.parent !== entity.id || ctx.mode !== 'single') {
            continue;
        }
        addColumn(table, column(`${tableName(entity)}_type`, 'TEXT', {notNull: Boolean(generalization.total)}));
        for (const id of generalization.children) {
            for (const attribute of (ctx.byId.get(id).attributes || []).filter(isPlain)) {
                attributeColumns(attribute).forEach((c) => addColumn(table, column(c.name, c.type)));
            }
        }
        if (!generalization.disjoint) {
            ctx.notes.push(`overlapping:${entity.name}`);
        }
    }
};

const addEntityTable = (ctx, entity) => {
    const table = addTable(ctx, tableName(entity));
    const generalization = ctx.childOf.get(entity.id);
    const concrete = generalization && ctx.mode === 'concrete';
    const parent = generalization ? ctx.byId.get(generalization.parent) : null;
    if (concrete) {
        // The attributes of the parent come first; the key is the key of the parent.
        for (const attribute of (parent.attributes || []).filter(isPlain)) {
            attributeColumns(attribute).forEach((c) => addColumn(table, column(c.name, c.type, {notNull: Boolean(attribute.key)})));
        }
    }
    if (entity.weak) {
        addInheritedKey(ctx, table, ownerOf(ctx, entity), `${tableName(ownerOf(ctx, entity))}_`);
    } else if (generalization && !concrete && !(entity.attributes || []).some(isKey)) {
        addInheritedKey(ctx, table, parent, '');
    }
    addPlainColumns(ctx, table, entity);
    table.primaryKey = keyOf(ctx, entity).map((c) => c.name);
    addSingleTable(ctx, table, entity);
};

// Multivalued attributes: a table with the key of the entity and the value.
const addMultivalued = (ctx, entity) => {
    for (const attribute of (entity.attributes || []).filter((a) => a.multi && !a.derived)) {
        const owner = tableFor(ctx, entity);
        const table = addTable(ctx, `${tableName(entity)}_${identifier(attribute.name)}`);
        const key = keyOf(ctx, entity);
        const names = key.map((c) => `${tableName(entity)}_${c.name}`);
        key.forEach((c, i) => addColumn(table, column(names[i], c.type, {notNull: true})));
        table.foreignKeys.push({columns: names, table: owner.name, references: owner.primaryKey});
        const values = attributeColumns(attribute);
        values.forEach((c) => addColumn(table, column(c.name, c.type, {notNull: true})));
        table.primaryKey = [...names, ...values.map((c) => c.name)];
    }
};

const relationshipColumns = (relationship) => (relationship.attributes || []).filter(isPlain).flatMap(attributeColumns);

// 1:N has the foreign key on the N side, 1:1 on the side with total participation (else on the second end).
const addForeignKeyRelationship = (ctx, relationship) => {
    const ends = relationship.ends;
    const many = ends.filter((end) => end.card === 'N');
    const manyEnd = many[0] || (ends[0].total && !ends[1].total ? ends[0] : ends[1]);
    const oneEnd = ends.find((end) => end !== manyEnd);
    const table = tableFor(ctx, ctx.byId.get(manyEnd.entity));
    // A relationship of an entity with itself needs a role, or the name of the relationship, for the column.
    const role = oneEnd.role || (manyEnd.entity === oneEnd.entity ? relationship.name : '');
    const names = addForeignKey(ctx, table, ctx.byId.get(oneEnd.entity), role, {notNull: Boolean(manyEnd.total)});
    if (!many.length) {
        table.uniques.push(names);
    }
    relationshipColumns(relationship).forEach((c) => {
        addColumn(table, column(`${identifier(relationship.name)}_${c.name}`, c.type));
    });
};

// M:N, and relationships of three or more entities: a table with the keys of all of them.
const addJunctionTable = (ctx, relationship) => {
    const ends = relationship.ends;
    const table = addTable(ctx, identifier(relationship.name));
    const keys = ends.map((end, i) => {
        const target = ctx.byId.get(end.entity);
        const same = ends.filter((other) => other.entity === end.entity).length > 1;
        const number = ends.slice(0, i).filter((other) => other.entity === end.entity).length + 1;
        return addForeignKey(ctx, table, target, end.role || (same ? `${tableName(target)}${number}` : ''), {notNull: true});
    });
    // With three ends or more, a 1 end is not part of the key: the other ends decide it.
    const oneIndex = ends.findIndex((end) => end.card === '1');
    table.primaryKey = (ends.length > 2 && oneIndex >= 0 ? keys.filter((names, i) => i !== oneIndex) : keys).flat();
    relationshipColumns(relationship).forEach((c) => addColumn(table, column(c.name, c.type)));
};

/**
 * Translate a model to tables.
 *
 * @param {Object} model A model that checkModel accepts
 * @param {Object} [options]
 * @param {string} [options.generalization] 'children' (a table for the parent and one for each child, which shares
 *     the key of the parent), 'single' (one table with a type column) or 'concrete' (a table for each child with the
 *     attributes of the parent)
 * @returns {{tables: Array<Object>, sql: string, notes: string[]}} each table is {name, columns, primaryKey, foreignKeys,
 *     uniques}; foreignKeys are {columns, table, references}
 */
export const translate = (model, options = {}) => {
    const ctx = context(model, GENERALIZATION_MODES.includes(options.generalization) ? options.generalization : 'children');
    model.entities.filter((entity) => !ctx.absorbed.has(entity.id)).forEach((entity) => addEntityTable(ctx, entity));
    model.entities.forEach((entity) => addMultivalued(ctx, entity));
    for (const relationship of model.relationships || []) {
        // The weak entity of an identifying relationship already holds the key of its owner.
        if (model.entities.some((entity) => entity.weak && entity.identifiedBy === relationship.id)) {
            continue;
        }
        if (relationship.ends.length === 2 && relationship.ends.filter((end) => end.card === 'N').length < 2) {
            addForeignKeyRelationship(ctx, relationship);
        } else {
            addJunctionTable(ctx, relationship);
        }
    }
    const tables = [...ctx.tables.values()];
    return {tables, sql: toSql(tables), notes: ctx.notes};
};

/**
 * CREATE TABLE statements (SQLite dialect) for the tables of a translation.
 *
 * @param {Array<Object>} tables
 * @returns {string}
 */
export const toSql = (tables) => {
    // Tables that others refer to come first, as far as the references allow.
    const ordered = [];
    const pending = [...tables];
    while (pending.length) {
        const index = pending.findIndex((table) => table.foreignKeys.every((fk) =>
            fk.table === table.name || ordered.some((done) => done.name === fk.table)));
        ordered.push(...pending.splice(index < 0 ? 0 : index, 1));
    }
    return ordered.map((table) => {
        const lines = table.columns.map((col) => `    ${col.name} ${col.type}${col.notNull && !table.primaryKey.includes(col.name)
            ? ' NOT NULL' : ''}${col.unique ? ' UNIQUE' : ''}`);
        if (table.primaryKey.length) {
            lines.push(`    PRIMARY KEY (${table.primaryKey.join(', ')})`);
        }
        table.uniques.forEach((cols) => lines.push(`    UNIQUE (${cols.join(', ')})`));
        table.foreignKeys.forEach((fk) => lines.push(
            `    FOREIGN KEY (${fk.columns.join(', ')}) REFERENCES ${fk.table} (${fk.references.join(', ')})`));
        return `CREATE TABLE ${table.name} (\n${lines.join(',\n')}\n);`;
    }).join('\n\n');
};
