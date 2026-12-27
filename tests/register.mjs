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
 * Node ESM loader hook that resolves extensionless relative Moodle AMD imports, and those of filter_dblab/..., to .js files.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {register} from 'node:module';

const src = new URL('../amd/src/', import.meta.url).href;
const loaderSrc = `
export async function resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('filter_dblab/')) {
        return nextResolve('${src}' + specifier.slice('filter_dblab/'.length) + '.js', context);
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z]+$/i.test(specifier)) {
        return nextResolve(specifier + '.js', context);
    }
    return nextResolve(specifier, context);
}
`;

register(`data:text/javascript,${encodeURIComponent(loaderSrc)}`, import.meta.url);
