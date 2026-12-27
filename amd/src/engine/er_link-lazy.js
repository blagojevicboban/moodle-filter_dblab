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
 * Connecting two elements of a conceptual ER model, chosen one after the other with the keyboard.
 *
 * @module     filter_dblab/engine/er_link-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Connect two elements; the model is changed.
 *
 * Two entities get a new relationship 1:N, an entity and a relationship a new end, an entity and a generalization a new
 * subtype. The order of the two matters only for two entities: the first one is on the side 1.
 *
 * @param {Object} model A model of er-v1
 * @param {{kind: string, id: string}} from
 * @param {{kind: string, id: string}} to
 * @param {{id: string, name: string}} fresh Id and name for a new relationship
 * @returns {{kind: string, id: string}|null} The relationship or generalization which connects them, or null when they
 *     cannot be connected or already are
 */
export const linkElements = (model, from, to, fresh) => {
    const entities = [from, to].filter((e) => e.kind === 'entity');
    if (!entities.length || (from.kind === to.kind && from.id === to.id)) {
        return null;
    }
    if (entities.length === 2) {
        model.relationships.push({id: fresh.id, name: fresh.name, attributes: [],
            ends: [{entity: from.id, card: '1'}, {entity: to.id, card: 'N'}]});
        return {kind: 'relationship', id: fresh.id};
    }
    const entity = entities[0].id;
    const other = from.kind === 'entity' ? to : from;
    if (other.kind === 'relationship') {
        const relationship = model.relationships.find((r) => r.id === other.id);
        if (!relationship || relationship.ends.some((end) => end.entity === entity)) {
            return null;
        }
        relationship.ends.push({entity, card: 'N'});
        return other;
    }
    const generalization = model.generalizations.find((g) => (g.id || g.parent) === other.id);
    if (!generalization || generalization.parent === entity || generalization.children.includes(entity)) {
        return null;
    }
    generalization.children.push(entity);
    return other;
};
