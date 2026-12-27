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
 * ORM view panel: C# classes of the live schema and a small LINQ/SQL query builder.
 *
 * @module     filter_dblab/ui/orm_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {describeModel, generateClasses, buildQuery} from '../engine/orm-lazy';

const OPS = ['=', '<>', '<', '<=', '>', '>=', 'LIKE'];

const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) {
        node.className = className;
    }
    if (text !== undefined) {
        node.textContent = text;
    }
    return node;
};

const code = (text, label) => {
    const node = make('pre', 'small dblab-code border rounded p-2 mb-2 font-monospace', text);
    // Long lines scroll sideways: let the keyboard reach the block, and name it for a screen reader.
    node.tabIndex = 0;
    node.setAttribute('aria-label', label);
    return node;
};

const select = (options, label) => {
    const node = make('select', 'form-select form-select-sm w-auto');
    node.setAttribute('aria-label', label);
    for (const [value, text] of options) {
        const option = make('option', '', text);
        option.value = value;
        node.appendChild(option);
    }
    return node;
};

/**
 * Render the ORM view into the output container.
 *
 * @param {HTMLElement} host Output element
 * @param {Object} schema Introspected schema
 * @param {Object<string, string>} strings Localised UI strings
 */
export const renderOrm = (host, schema, strings) => {
    host.textContent = '';
    if (!schema.tables.length) {
        host.appendChild(make('div', 'small text-muted', strings.notables));
        return;
    }
    host.appendChild(make('h4', 'h6 fw-bold small mb-1', strings.ormclasses));
    host.appendChild(code(generateClasses(schema), strings.ormclasses));
    host.appendChild(make('h4', 'h6 fw-bold small mb-1', strings.ormquery));

    const entities = describeModel(schema);
    const form = make('div', 'd-flex flex-wrap gap-2 align-items-center mb-2');
    form.setAttribute('role', 'group');
    form.setAttribute('aria-label', strings.ormquery);
    const table = select(entities.map((e) => [e.table, e.table]), strings.ormtable);
    const column = select([], strings.ormcolumn);
    const op = select(OPS.map((o) => [o, o]), strings.ormoperator);
    const value = make('input', 'form-control form-control-sm w-auto');
    value.setAttribute('aria-label', strings.ormvalue);
    value.placeholder = strings.ormvalue;
    const order = select([], strings.ormorder);
    const desc = make('input', 'form-check-input');
    desc.type = 'checkbox';
    const descLabel = make('label', 'form-check-label small');
    descLabel.append(desc, ' ', strings.ormdesc);
    const navs = make('span', 'small');
    navs.setAttribute('role', 'group');
    navs.setAttribute('aria-label', strings.ormnavigations);
    form.append(table, column, op, value, order, descLabel, navs);
    const result = make('div');
    result.setAttribute('aria-live', 'polite');
    host.append(form, result);

    const navChecks = [];
    const refill = () => {
        const entity = entities.find((e) => e.table === table.value);
        const columns = entity.props.map((p) => [p.column, p.column]);
        column.replaceChildren(...[['', '-']].concat(columns).map(([v, t]) => Object.assign(make('option', '', t), {value: v})));
        order.replaceChildren(...[['', '-']].concat(columns).map(([v, t]) => Object.assign(make('option', '', t), {value: v})));
        navs.textContent = '';
        navChecks.length = 0;
        for (const nav of entity.references.concat(entity.collections)) {
            const box = make('input', 'form-check-input');
            box.type = 'checkbox';
            const label = make('label', 'form-check-label me-2');
            label.append(box, ' ', nav.name);
            navs.appendChild(label);
            navChecks.push({nav, box});
        }
    };
    const update = () => {
        const query = {table: table.value, where: [], orderBy: [], include: [], lazy: []};
        if (column.value) {
            query.where.push({column: column.value, op: op.value, value: value.value});
        }
        if (order.value) {
            query.orderBy.push({column: order.value, desc: desc.checked});
        }
        for (const {nav, box} of navChecks) {
            (box.checked ? query.include : query.lazy).push(nav.name);
        }
        const built = buildQuery(schema, query);
        result.textContent = '';
        if (built.error) {
            const alert = make('div', 'alert alert-danger py-1 px-2 small', strings['ormerr_' + built.error] || built.error);
            alert.setAttribute('role', 'alert');
            result.appendChild(alert);
            return;
        }
        result.append(make('div', 'small text-muted', 'LINQ'), code(built.linq, 'LINQ'),
            make('div', 'small text-muted', 'SQL'), code(built.sql, 'SQL'));
        if (built.nPlusOne.length) {
            const lazyQueries = built.queries.concat(built.nPlusOne).join('\n');
            result.append(make('div', 'small text-muted', strings.ormnplus), code(lazyQueries, strings.ormnplus));
        }
    };
    table.addEventListener('change', () => {
        refill();
        update();
    });
    [column, op, order, desc].forEach((node) => node.addEventListener('change', update));
    value.addEventListener('input', update);
    navs.addEventListener('change', update);
    refill();
    update();
};
