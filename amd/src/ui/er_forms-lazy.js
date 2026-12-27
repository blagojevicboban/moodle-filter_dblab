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
 * Forms of the conceptual ER editor: the properties of an entity, a relationship or a generalization.
 *
 * Every field changes the model at once. The notify callback gets 'soft' when only the drawing has to be redrawn and
 * 'hard' when the form has to be built again (a row was added or removed, a name that other forms list changed).
 *
 * @module     filter_dblab/ui/er_forms-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

let seq = 0;

/**
 * Create an element.
 *
 * @param {string} tag
 * @param {Object} [props] properties, "class" and "text" included
 * @param {...(Node|string)} children
 * @returns {HTMLElement}
 */
export const h = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key === 'class') {
            node.className = value;
        } else if (key === 'text') {
            node.textContent = value;
        } else if (key.includes('-')) {
            // An attribute such as aria-live is not a property under this name.
            node.setAttribute(key, value);
        } else {
            node[key] = value;
        }
    }
    node.append(...children);
    return node;
};

const field = (label, control) => {
    const id = `dblab-ce-${++seq}`;
    control.id = id;
    return h('div', {className: 'mb-2'}, h('label', {htmlFor: id, className: 'form-label small mb-0', text: label}), control);
};

const textInput = (value, onInput) => {
    const input = h('input', {type: 'text', className: 'form-control form-control-sm', value: value ?? ''});
    input.addEventListener('input', () => onInput(input.value));
    return input;
};

const checkbox = (label, checked, onChange) => {
    const id = `dblab-ce-${++seq}`;
    const input = h('input', {type: 'checkbox', id, className: 'form-check-input', checked: Boolean(checked)});
    input.addEventListener('change', () => onChange(input.checked));
    const text = h('label', {htmlFor: id, className: 'form-check-label small', text: label});
    return h('div', {className: 'form-check form-check-inline'}, input, text);
};

const select = (options, value, onChange) => {
    const control = h('select', {className: 'form-select form-select-sm'});
    for (const [optionValue, label] of options) {
        control.append(h('option', {value: optionValue, text: label, selected: optionValue === value}));
    }
    control.addEventListener('change', () => onChange(control.value));
    return control;
};

const fieldset = (title) => h('fieldset', {className: 'border rounded p-2 mb-2'},
    h('legend', {className: 'fs-6 float-none w-auto px-1', text: title}));

const removeButton = (label, onClick) => {
    const button = h('button', {type: 'button', className: 'btn btn-sm btn-outline-danger', text: label});
    button.addEventListener('click', onClick);
    return button;
};

const addButton = (label, onClick) => {
    const button = h('button', {type: 'button', className: 'btn btn-sm btn-outline-secondary mb-2', text: label});
    button.addEventListener('click', onClick);
    return button;
};

/**
 * The rows of the attributes of an element.
 *
 * @param {Object} owner Entity or relationship, with an attributes list
 * @param {Object} s Strings
 * @param {Function} notify
 * @returns {HTMLElement}
 */
const attributeRows = (owner, s, notify) => {
    owner.attributes = owner.attributes || [];
    const box = fieldset(s.ce_attributes);
    for (const attribute of owner.attributes) {
        const flags = h('div', {},
            checkbox(s.ce_key, attribute.key, (v) => {
                attribute.key = v;
                notify('soft');
            }),
            checkbox(s.ce_multi, attribute.multi, (v) => {
                attribute.multi = v;
                notify('soft');
            }),
            checkbox(s.ce_derived, attribute.derived, (v) => {
                attribute.derived = v;
                notify('soft');
            }));
        const components = textInput((attribute.components || []).map((c) => c.name).join(', '), (value) => {
            const names = value.split(',').map((name) => name.trim()).filter(Boolean);
            attribute.components = names.length ? names.map((name) => ({name})) : undefined;
            notify('soft');
        });
        box.append(h('div', {className: 'border-bottom pb-1 mb-2'},
            field(s.ce_attrname, textInput(attribute.name, (v) => {
                attribute.name = v;
                notify('soft');
            })),
            field(s.ce_type, textInput(attribute.type, (v) => {
                attribute.type = v || undefined;
                notify('soft');
            })),
            field(s.ce_composite, components),
            flags,
            removeButton(s.ce_remove, () => {
                owner.attributes = owner.attributes.filter((a) => a !== attribute);
                notify('hard');
            })));
    }
    box.append(addButton(s.ce_addattribute, () => {
        owner.attributes.push({name: s.ce_newattribute});
        notify('hard');
    }));
    return box;
};

const entityOptions = (model) => model.entities.map((entity) => [entity.id, entity.name]);

const entityForm = (model, entity, s, notify) => {
    const identifying = (model.relationships || []).filter((r) => (r.ends || []).some((end) => end.entity === entity.id));
    const choices = identifying.map((r) => [r.id, r.name]);
    return h('div', {},
        field(s.ce_name, textInput(entity.name, (v) => {
            entity.name = v;
            notify('hard-list');
        })),
        checkbox(s.ce_weak, entity.weak, (v) => {
            entity.weak = v;
            notify('hard');
        }),
        entity.weak ? field(s.ce_identifiedby, select([['', '-'], ...choices], entity.identifiedBy || '',
            (v) => {
                entity.identifiedBy = v || undefined;
                const relationship = identifying.find((r) => r.id === v);
                if (relationship) {
                    relationship.identifying = true;
                }
                notify('soft');
            })) : h('span'),
        attributeRows(entity, s, notify));
};

const endRow = (model, relationship, end, s, notify) => h('div', {className: 'border rounded p-2 mb-2'},
    field(s.ce_entity, select(entityOptions(model), end.entity, (v) => {
        end.entity = v;
        notify('soft');
    })),
    field(s.ce_card, select([['1', '1'], ['N', 'N']], end.card, (v) => {
        end.card = v;
        notify('soft');
    })),
    field(s.ce_role, textInput(end.role, (v) => {
        end.role = v || undefined;
        notify('soft');
    })),
    checkbox(s.ce_total, end.total, (v) => {
        end.total = v;
        notify('soft');
    }),
    removeButton(s.ce_remove, () => {
        relationship.ends = relationship.ends.filter((e) => e !== end);
        notify('hard');
    }));

const relationshipForm = (model, relationship, s, notify) => {
    relationship.ends = relationship.ends || [];
    const ends = fieldset(s.ce_ends);
    relationship.ends.forEach((end) => ends.append(endRow(model, relationship, end, s, notify)));
    ends.append(addButton(s.ce_addend, () => {
        relationship.ends.push({entity: model.entities[0]?.id, card: 'N'});
        notify('hard');
    }));
    return h('div', {},
        field(s.ce_name, textInput(relationship.name, (v) => {
            relationship.name = v;
            notify('hard-list');
        })),
        checkbox(s.ce_identifying, relationship.identifying, (v) => {
            relationship.identifying = v;
            notify('soft');
        }),
        ends,
        attributeRows(relationship, s, notify));
};

const generalizationForm = (model, generalization, s, notify) => {
    const children = fieldset(s.ce_children);
    for (const [id, name] of entityOptions(model).filter(([id]) => id !== generalization.parent)) {
        children.append(checkbox(name, generalization.children.includes(id), (v) => {
            generalization.children = v ? [...generalization.children, id] : generalization.children.filter((c) => c !== id);
            notify('soft');
        }));
    }
    return h('div', {},
        field(s.ce_parent, select(entityOptions(model), generalization.parent, (v) => {
            generalization.parent = v;
            generalization.children = generalization.children.filter((c) => c !== v);
            notify('hard');
        })),
        children,
        checkbox(s.ce_disjoint, generalization.disjoint, (v) => {
            generalization.disjoint = v;
            notify('soft');
        }),
        checkbox(s.ce_total, generalization.total, (v) => {
            generalization.total = v;
            notify('soft');
        }));
};

/**
 * The form of the selected element.
 *
 * @param {Object} model
 * @param {?{kind: string, id: string}} selected
 * @param {Object} s Strings
 * @param {Function} notify Called with 'soft', 'hard' or 'hard-list'
 * @returns {HTMLElement}
 */
export const buildForm = (model, selected, s, notify) => {
    const pools = {entity: model.entities, relationship: model.relationships || [], generalization: model.generalizations || []};
    const idOf = (candidate) => candidate.id || candidate.parent;
    const item = selected ? (pools[selected.kind] || []).find((candidate) => idOf(candidate) === selected.id) : null;
    if (!item) {
        return h('p', {className: 'small text-muted', text: s.ce_noselection});
    }
    const forms = {entity: entityForm, relationship: relationshipForm, generalization: generalizationForm};
    const form = forms[selected.kind](model, item, s, notify);
    form.append(removeButton(s.ce_delete, () => {
        const list = pools[selected.kind];
        list.splice(list.indexOf(item), 1);
        if (selected.kind === 'entity') {
            // The ends and generalizations that name the entity go with it.
            model.relationships = (model.relationships || []).map((r) => ({...r, ends: r.ends.filter((e) => e.entity !== item.id)}))
                .filter((r) => r.ends.length > 1);
            model.generalizations = (model.generalizations || []).filter((g) => g.parent !== item.id)
                .map((g) => ({...g, children: g.children.filter((c) => c !== item.id)})).filter((g) => g.children.length);
        }
        notify('deleted');
    }));
    return form;
};
