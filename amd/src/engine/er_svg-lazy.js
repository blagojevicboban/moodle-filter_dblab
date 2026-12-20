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
 * Drawing of a conceptual ER model (er-v1) in Chen's notation as SVG text.
 *
 * Entities are rectangles (a weak entity has a double border), relationships diamonds (double for an identifying
 * one), attributes ellipses (the key underlined, a multivalued one double, a derived one dashed, a composite one with
 * its components). Total participation is a double line, the cardinality 1 or N stands at the entity. A generalization
 * is a triangle with ISA, d (disjoint) or o (overlapping), and a double line to the parent when it is total.
 *
 * Elements carry data-kind and data-id so that an editor can find what was clicked. Elements without x and y get a place
 * from layout().
 *
 * @module     filter_dblab/engine/er_svg-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const ENTITY_W = 120;
export const ENTITY_H = 44;
const DIAMOND_W = 76;
const DIAMOND_H = 34;
const ATTR_RX = 52;
const ATTR_RY = 17;
const COLUMN = 400;
const ROW = 330;

const escapeXml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
    "'": '&#39;'}[c]));

/**
 * Give a place to every entity and relationship that has none; the model is changed.
 *
 * Entities go on a grid, a relationship between its first two entities, a generalization below its parent.
 *
 * @param {Object} model
 * @returns {Object} the same model
 */
export const layout = (model) => {
    const perRow = Math.max(2, Math.ceil(Math.sqrt(model.entities.length)));
    model.entities.forEach((entity, i) => {
        if (typeof entity.x !== 'number' || typeof entity.y !== 'number') {
            entity.x = 200 + (i % perRow) * COLUMN;
            entity.y = 190 + Math.floor(i / perRow) * ROW;
        }
    });
    const byId = new Map(model.entities.map((entity) => [entity.id, entity]));
    (model.relationships || []).forEach((relationship, i) => {
        if (typeof relationship.x === 'number' && typeof relationship.y === 'number') {
            return;
        }
        const ends = (relationship.ends || []).map((end) => byId.get(end.entity)).filter(Boolean);
        if (ends.length) {
            relationship.x = ends.reduce((sum, e) => sum + e.x, 0) / ends.length + (ends.length === 1 ? 0 : 0);
            relationship.y = ends.reduce((sum, e) => sum + e.y, 0) / ends.length + (ends.length === 1 ? 90 : (i % 2) * 20);
        } else {
            relationship.x = 150 + i * 140;
            relationship.y = 60;
        }
    });
    (model.generalizations || []).forEach((generalization) => {
        const parent = byId.get(generalization.parent);
        if (parent && (typeof generalization.x !== 'number' || typeof generalization.y !== 'number')) {
            const children = generalization.children.map((id) => byId.get(id)).filter(Boolean);
            generalization.x = children.length ? children.reduce((sum, e) => sum + e.x, 0) / children.length : parent.x;
            generalization.y = parent.y + (children.length ? (children[0].y - parent.y) / 2 : 90);
        }
    });
    return model;
};

/**
 * Where the attributes of an element are drawn: on a ring around it, away from the middle of the model.
 *
 * @param {{x: number, y: number}} owner
 * @param {number} count
 * @param {number} radius
 * @param {boolean} above Draw above the owner (relationships), not below
 * @returns {Array<{x: number, y: number}>}
 */
const ring = (owner, count, radius, above) => {
    const spread = Math.min(Math.PI * 1.6, Math.max(0.9, count * 0.75));
    return Array.from({length: count}, (unused, i) => {
        const angle = -Math.PI / 2 - spread / 2 + (count === 1 ? spread / 2 : (spread * i) / (count - 1)) + Math.PI;
        return {x: owner.x + Math.cos(angle) * radius * 1.5, y: owner.y + Math.sin(angle) * radius * (above ? -1 : 1)};
    });
};

const num = (value) => value.toFixed(1);

const line = (x1, y1, x2, y2, extra = '') => `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" ${extra}/>`;

const text = (x, y, label, extra = '') => {
    return `<text x="${num(x)}" y="${num(y)}" text-anchor="middle" dominant-baseline="central" ${extra}>${escapeXml(label)}</text>`;
};

const ellipse = (x, y, rx, ry, extra = '') => `<ellipse cx="${num(x)}" cy="${num(y)}" rx="${rx}" ry="${ry}" ${extra}/>`;

/**
 * One attribute (and the components of a composite one) around its owner.
 *
 * @param {Object} attribute
 * @param {{x: number, y: number}} place
 * @param {{x: number, y: number}} owner
 * @returns {string}
 */
const drawAttribute = (attribute, place, owner) => {
    const dashed = attribute.derived ? ' stroke-dasharray="5 3"' : '';
    let svg = line(owner.x, owner.y, place.x, place.y, 'class="er-link"');
    const parts = Array.isArray(attribute.components) ? attribute.components : [];
    parts.forEach((component, i) => {
        const away = Math.atan2(place.y - owner.y, place.x - owner.x) + (i - (parts.length - 1) / 2) * 0.7;
        const spot = {x: place.x + Math.cos(away) * 95, y: place.y + Math.sin(away) * 60};
        svg += line(place.x, place.y, spot.x, spot.y, 'class="er-link"')
            + ellipse(spot.x, spot.y, 44, 14, 'class="er-shape"') + text(spot.x, spot.y, component.name, 'class="er-small"');
    });
    svg += ellipse(place.x, place.y, ATTR_RX, ATTR_RY, `class="er-shape"${dashed}`);
    if (attribute.multi) {
        svg += ellipse(place.x, place.y, ATTR_RX - 5, ATTR_RY - 4, `class="er-shape"${dashed}`);
    }
    return svg + text(place.x, place.y, attribute.name, attribute.key ? 'class="er-key" text-decoration="underline"' : '');
};

const drawAttributes = (owner, attributes, above = false) => {
    const places = ring(owner, (attributes || []).length, 105, above);
    return (attributes || []).map((attribute, i) => drawAttribute(attribute, places[i], owner)).join('');
};

const entityShape = (entity) => {
    const x = entity.x - ENTITY_W / 2;
    const y = entity.y - ENTITY_H / 2;
    let svg = `<rect x="${x}" y="${y}" width="${ENTITY_W}" height="${ENTITY_H}" class="er-shape"/>`;
    if (entity.weak) {
        svg += `<rect x="${x + 5}" y="${y + 5}" width="${ENTITY_W - 10}" height="${ENTITY_H - 10}" class="er-shape"/>`;
    }
    return svg + text(entity.x, entity.y, entity.name, 'class="er-name"');
};

const diamond = (x, y, w, h) => `${x - w},${y} ${x},${y - h} ${x + w},${y} ${x},${y + h}`;

const relationshipShape = (relationship) => {
    let svg = `<polygon points="${diamond(relationship.x, relationship.y, DIAMOND_W, DIAMOND_H)}" class="er-shape"/>`;
    if (relationship.identifying) {
        svg += `<polygon points="${diamond(relationship.x, relationship.y, DIAMOND_W - 7, DIAMOND_H - 5)}" class="er-shape"/>`;
    }
    return svg + text(relationship.x, relationship.y, relationship.name, 'class="er-name"');
};

// A line between two places, doubled when the participation is total.
const participation = (from, to, total) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const nx = ((to.y - from.y) / length) * 2.5;
    const ny = (-(to.x - from.x) / length) * 2.5;
    if (!total) {
        return line(from.x, from.y, to.x, to.y, 'class="er-link"');
    }
    return line(from.x + nx, from.y + ny, to.x + nx, to.y + ny, 'class="er-link"')
        + line(from.x - nx, from.y - ny, to.x - nx, to.y - ny, 'class="er-link"');
};

// A point on the line from an entity to the other element, outside the rectangle of the entity.
const labelPlace = (entity, other) => {
    const dx = other.x - entity.x;
    const dy = other.y - entity.y;
    const length = Math.hypot(dx, dy) || 1;
    const reach = Math.min(Math.abs(ENTITY_W / 2 / (dx / length || 1e-9)), Math.abs(ENTITY_H / 2 / (dy / length || 1e-9))) + 14;
    return {x: entity.x + (dx / length) * reach - (dy / length) * 9, y: entity.y + (dy / length) * reach + (dx / length) * 9};
};

const drawRelationship = (relationship, byId) => {
    let svg = '';
    const seen = new Map();
    for (const end of relationship.ends || []) {
        const entity = byId.get(end.entity);
        if (!entity) {
            continue;
        }
        // A relationship of an entity with itself is drawn with its ends a little apart.
        const nth = seen.get(end.entity) || 0;
        seen.set(end.entity, nth + 1);
        const target = {x: entity.x + nth * 30 - (nth ? 15 : 0), y: entity.y + (nth ? ENTITY_H / 2 : 0)};
        svg += participation(relationship, target, end.total);
        const place = labelPlace(entity, relationship);
        svg += text(place.x + nth * 18, place.y, end.card + (end.role ? ` ${end.role}` : ''), 'class="er-card"');
    }
    return `<g data-kind="relationship" data-id="${escapeXml(relationship.id)}">${svg}${relationshipShape(relationship)}`
        + `${drawAttributes(relationship, relationship.attributes, true)}</g>`;
};

const drawGeneralization = (generalization, byId) => {
    const parent = byId.get(generalization.parent);
    if (!parent) {
        return '';
    }
    const {x, y} = generalization;
    let svg = participation({x, y}, parent, generalization.total);
    for (const id of generalization.children) {
        const child = byId.get(id);
        if (child) {
            svg += line(x, y, child.x, child.y, 'class="er-link"');
        }
    }
    const kind = generalization.disjoint ? 'd' : 'o';
    svg += `<polygon points="${x - 16},${y + 12} ${x + 16},${y + 12} ${x},${y - 14}" class="er-shape"/>`
        + text(x, y + 3, kind, 'class="er-small"') + text(x + 30, y - 4, 'ISA', 'class="er-small"');
    return `<g data-kind="generalization" data-id="${escapeXml(generalization.id || generalization.parent)}">${svg}</g>`;
};

/**
 * The element which a navigation key selects: arrows go to the next or previous element (round the ring), Home and End to
 * the first and the last.
 *
 * @param {string} key Value of KeyboardEvent.key
 * @param {number} index Index of the selected element, -1 for none
 * @param {number} total Number of elements
 * @returns {number} New index, or -1 when the key does not navigate or there is nothing to select
 */
export const navigateIndex = (key, index, total) => {
    if (total < 1) {
        return -1;
    }
    const forward = ['ArrowRight', 'ArrowDown'];
    const backward = ['ArrowLeft', 'ArrowUp'];
    if (key === 'Home') {
        return 0;
    }
    if (key === 'End') {
        return total - 1;
    }
    if (forward.includes(key)) {
        return index < 0 ? 0 : (index + 1) % total;
    }
    if (backward.includes(key)) {
        return index < 0 ? total - 1 : (index - 1 + total) % total;
    }
    return -1;
};

/**
 * The shift of the selected element for Alt + arrow (10 units; with Shift 1 unit).
 *
 * @param {string} key Value of KeyboardEvent.key
 * @param {boolean} shift Shift is held
 * @returns {{dx: number, dy: number}|null} Null when the key does not move
 */
export const moveDelta = (key, shift) => {
    const step = shift ? 1 : 10;
    const deltas = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]};
    return deltas[key] ? {dx: deltas[key][0], dy: deltas[key][1]} : null;
};

export const fill = (template, values) => String(template).replace(/\{\$a->(\w+)\}/g, (all, key) => values[key] ?? '');

/**
 * The diagram as sentences, for a screen reader: every entity with its attributes, every relationship with its ends and
 * every generalization. The same information as the picture, in reading order.
 *
 * @param {Object} model A model of er-v1
 * @param {Object} s Language strings (ce_desc_*, ce_key, ce_multi, ce_derived)
 * @returns {string[]} One sentence per element
 */
export const describeModel = (model, s) => {
    const name = new Map(model.entities.map((entity) => [entity.id, entity.name]));
    const lines = [];
    for (const entity of model.entities) {
        const attrs = (entity.attributes || []).map((a) => {
            const flags = [a.key ? s.ce_key : '', a.multi ? s.ce_multi : '', a.derived ? s.ce_derived : '']
                .filter(Boolean).join(', ');
            const parts = Array.isArray(a.components) && a.components.length
                ? ` [${a.components.map((c) => c.name).join(', ')}]` : '';
            return `${a.name}${parts}${flags ? ` (${flags})` : ''}`;
        });
        lines.push(fill(s.ce_desc_entity, {name: entity.name, weak: entity.weak ? s.ce_desc_weak : '',
            attrs: attrs.length ? attrs.join('; ') : s.ce_desc_noattrs}));
    }
    for (const rel of model.relationships || []) {
        const ends = (rel.ends || []).map((end) => fill(s.ce_desc_end, {entity: name.get(end.entity) ?? end.entity,
            card: end.card, total: end.total ? s.ce_desc_total : ''})).join('; ');
        lines.push(fill(s.ce_desc_relationship, {name: rel.name, identifying: rel.identifying ? s.ce_desc_identifying : '',
            ends}));
    }
    for (const g of model.generalizations || []) {
        lines.push(fill(s.ce_desc_generalization, {parent: name.get(g.parent) ?? g.parent,
            children: (g.children || []).map((id) => name.get(id) ?? id).join(', '),
            kind: g.disjoint ? s.ce_desc_disjoint : s.ce_desc_overlapping, total: g.total ? s.ce_desc_totalgen : ''}));
    }
    return lines;
};

/**
 * The whole model as one SVG element.
 *
 * @param {Object} model A model of er-v1; elements without a place get one (see layout)
 * @param {Object} [options]
 * @param {string} [options.selected] data-id of the selected entity, relationship or generalization
 * @param {boolean} [options.standalone] add the style and the xmlns, so that the text can be saved as a file
 * @returns {{svg: string, width: number, height: number}}
 */
export const renderSvg = (model, options = {}) => {
    layout(model);
    const byId = new Map(model.entities.map((entity) => [entity.id, entity]));
    let body = (model.generalizations || []).map((g) => drawGeneralization(g, byId)).join('');
    body += (model.relationships || []).map((relationship) => drawRelationship(relationship, byId)).join('');
    for (const entity of model.entities) {
        body += `<g data-kind="entity" data-id="${escapeXml(entity.id)}">${drawAttributes(entity, entity.attributes)}`
            + `${entityShape(entity)}</g>`;
    }
    const xs = [];
    const ys = [];
    [...model.entities, ...(model.relationships || []), ...(model.generalizations || [])].forEach((item) => {
        xs.push(item.x);
        ys.push(item.y);
    });
    const width = Math.max(600, Math.max(0, ...xs) + 260);
    const height = Math.max(360, Math.max(0, ...ys) + 220);
    const style = '<style>.er-shape{fill:#fff;stroke:#333;stroke-width:1.5}.er-link{stroke:#333;stroke-width:1.3}'
        + 'text{font:13px sans-serif;fill:#111}.er-small{font-size:11px}.er-card{font-weight:bold;fill:#a00}'
        + (options.selected ? `[data-id="${escapeXml(options.selected)}"] .er-shape{stroke:#0a58ca;stroke-width:3}` : '')
        + '</style>';
    const namespace = options.standalone ? ' xmlns="http://www.w3.org/2000/svg"' : '';
    return {
        svg: `<svg${namespace} viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">`
            + `${options.standalone ? style : ''}${body}</svg>`,
        width,
        height,
    };
};

export const SVG_STYLE = '.er-shape{fill:#fff;stroke:#333;stroke-width:1.5}.er-link{stroke:#333;stroke-width:1.3}'
    + 'text{font:13px sans-serif;fill:#111}.er-small{font-size:11px}.er-card{font-weight:bold;fill:#a00}';
