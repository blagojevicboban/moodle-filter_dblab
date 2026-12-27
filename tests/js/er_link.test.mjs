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
 * Tests of connecting two elements of an ER model from the keyboard.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {linkElements} from 'filter_dblab/engine/er_link-lazy';
import {checkModel, translate} from 'filter_dblab/engine/er_model-lazy';

const entity = (id, name) => ({id, name, attributes: [{name: 'id', key: true, type: 'INTEGER'}]});
const model = () => ({schema: 'er-v1', entities: [entity('a', 'Author'), entity('b', 'Book'), entity('c', 'Copy')],
    relationships: [{id: 'r1', name: 'has', ends: [{entity: 'b', card: '1'}, {entity: 'c', card: 'N'}], attributes: []}],
    generalizations: [{id: 'g1', parent: 'a', children: ['b'], disjoint: true}]});
const e = (id) => ({kind: 'entity', id});
const fresh = {id: 'r2', name: 'writes'};

test('two entities get a relationship 1:N which translates to tables', () => {
    const m = model();
    assert.deepEqual(linkElements(m, e('a'), e('b'), fresh), {kind: 'relationship', id: 'r2'});
    assert.deepEqual(m.relationships[1], {id: 'r2', name: 'writes', attributes: [],
        ends: [{entity: 'a', card: '1'}, {entity: 'b', card: 'N'}]});
    m.generalizations = [];
    assert.deepEqual(checkModel(m), []);
    assert.match(translate(m).sql, /CREATE TABLE/);
});

test('an entity and a relationship or a generalization get a new end, in either order', () => {
    for (const swap of [false, true]) {
        const m = model();
        const link = (x, y) => (swap ? linkElements(m, y, x, fresh) : linkElements(m, x, y, fresh));
        assert.deepEqual(link(e('a'), {kind: 'relationship', id: 'r1'}), {kind: 'relationship', id: 'r1'});
        assert.deepEqual(m.relationships[0].ends[2], {entity: 'a', card: 'N'});
        assert.deepEqual(link(e('c'), {kind: 'generalization', id: 'g1'}), {kind: 'generalization', id: 'g1'});
        assert.deepEqual(m.generalizations[0].children, ['b', 'c']);
    }
});

test('what cannot be connected leaves the model as it was', () => {
    const m = model();
    const before = JSON.stringify(m);
    const r = {kind: 'relationship', id: 'r1'};
    const g = {kind: 'generalization', id: 'g1'};
    for (const [from, to] of [[e('a'), e('a')], [r, r], [r, g], [e('b'), r], [e('a'), g], [e('b'), g]]) {
        assert.equal(linkElements(m, from, to, fresh), null);
    }
    assert.equal(JSON.stringify(m), before);
});
