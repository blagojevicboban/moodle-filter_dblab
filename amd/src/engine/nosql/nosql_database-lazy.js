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
 * One interface over the three non-relational engines of DBLab: documents, key-value and graph.
 *
 * @module     filter_dblab/engine/nosql/nosql_database-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {MongoDatabase} from './mongo_engine-lazy';
import {KvDatabase} from './kv_engine-lazy';
import {GraphDatabase} from './graph_engine-lazy';

/**
 * Create an empty database of the model.
 *
 * @param {string} model "document", "kv" or "graph"
 * @returns {{model: string, impl: Object, load: Function, run: Function, summary: Function}}
 */
export const createNosql = (model) => {
    const kinds = {kv: KvDatabase, graph: GraphDatabase};
    const Engine = kinds[model] ?? MongoDatabase;
    const impl = new Engine();
    return {
        model: kinds[model] ? model : 'document',
        impl,
        /**
         * Run the script of a dataset.
         *
         * @param {string} script Statements
         * @returns {Array<Object>} Results of the statements
         */
        load: (script) => impl.run(script),
        /**
         * Run the statements of the student.
         *
         * @param {string} text Statements
         * @returns {Array<Object>} Results of the statements
         */
        run: (text) => impl.run(text),
        /**
         * @returns {Array<Object>} What the schema tree shows: collections, keys, or labels and types
         */
        summary: () => {
            if (impl instanceof GraphDatabase) {
                const d = impl.describe();
                return [...d.labels, ...d.types];
            }
            return impl.describe();
        },
    };
};
