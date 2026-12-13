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
 * Node unit tests for the text description of a conceptual ER model (screen readers).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {describeModel} from '../../amd/src/engine/er_svg.js';

const s = {
    ce_key: 'Key', ce_multi: 'Multivalued', ce_derived: 'Derived',
    ce_desc_entity: 'Entity {$a->name}{$a->weak}. Attributes: {$a->attrs}.', ce_desc_weak: ' (weak entity)',
    ce_desc_noattrs: 'no attributes', ce_desc_end: '{$a->entity} (cardinality {$a->card}{$a->total})',
    ce_desc_total: ', total participation', ce_desc_identifying: ' (identifying)',
    ce_desc_relationship: 'Relationship {$a->name}{$a->identifying} connects {$a->ends}.',
    ce_desc_generalization: '{$a->parent} is generalized into {$a->children} ({$a->kind}{$a->total}).',
    ce_desc_disjoint: 'disjoint', ce_desc_overlapping: 'overlapping', ce_desc_totalgen: ', total',
};

test('describeModel reads entities, relationships and generalizations', () => {
    const model = {
        entities: [
            {id: 'e1', name: 'Ucenik', attributes: [{name: 'id', key: true}, {name: 'telefon', multi: true},
                {name: 'adresa', components: [{name: 'ulica'}, {name: 'grad'}]}]},
            {id: 'e2', name: 'Odeljenje', attributes: []},
            {id: 'e3', name: 'Stavka', weak: true, attributes: [{name: 'rb', derived: true}]},
        ],
        relationships: [{id: 'r1', name: 'pripada', identifying: true,
            ends: [{entity: 'e1', card: 'N', total: true}, {entity: 'e2', card: '1'}]}],
        generalizations: [{id: 'g1', parent: 'e1', children: ['e3'], disjoint: false, total: true}],
    };
    assert.deepEqual(describeModel(model, s), [
        'Entity Ucenik. Attributes: id (Key); telefon (Multivalued); adresa [ulica, grad].',
        'Entity Odeljenje. Attributes: no attributes.',
        'Entity Stavka (weak entity). Attributes: rb (Derived).',
        'Relationship pripada (identifying) connects Ucenik (cardinality N, total participation); Odeljenje (cardinality 1).',
        'Ucenik is generalized into Stavka (overlapping, total).',
    ]);
});
