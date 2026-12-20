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
 * Node unit tests for the key-value model (Redis commands).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {KvDatabase, splitArgs} = await import(pathToFileURL(path.join(repoRoot, 'amd/src/engine/nosql/kv_engine-lazy.js')).href);

const out = (db, text) => db.run(text).map((r) => (r.kind === 'error' ? `(error) ${r.message}` : r.text));

test('arguments are split like redis-cli does', () => {
    assert.deepEqual(splitArgs('SET name "Ana Anić" EX 10'), ['SET', 'name', 'Ana Anić', 'EX', '10']);
    assert.deepEqual(splitArgs("set k 'a b'"), ['set', 'k', 'a b']);
    assert.throws(() => splitArgs('SET k "open'), /unbalanced quotes/);
});

test('strings: set, get, counters, options', () => {
    const db = new KvDatabase();
    assert.deepEqual(out(db, 'SET naziv "Škola"\nGET naziv\nGET nema\nINCR posete\nINCRBY posete 10\nDECR posete\nAPPEND naziv " TSP"\nSTRLEN naziv'),
        ['OK', '"Škola"', '(nil)', '(integer) 1', '(integer) 11', '(integer) 10', '(integer) 9', '(integer) 9']);
    assert.deepEqual(out(db, 'SET k 1 NX\nSET k 2 NX\nSET zz 2 XX\nGET k'), ['OK', '(nil)', '(nil)', '"1"']);
    assert.deepEqual(out(db, 'MSET a 1 b 2\nMGET a b c\nDEL a b c\nEXISTS a\nTYPE k'),
        ['OK', '1) "1"\n2) "2"\n3) (nil)', '(integer) 2', '(integer) 0', 'string']);
    assert.deepEqual(out(db, 'SET s abc\nINCR s'), ['OK', '(error) ERR value is not an integer or out of range']);
});

test('keys expire with the clock; ADVANCE moves it', () => {
    let t = 1000000;
    const db = new KvDatabase(() => t);
    assert.deepEqual(out(db, 'SET sesija x EX 30\nTTL sesija\nTTL nema\nSET trajno 1\nTTL trajno'),
        ['OK', '(integer) 30', '(integer) -2', 'OK', '(integer) -1']);
    t += 10000;
    assert.deepEqual(out(db, 'TTL sesija'), ['(integer) 20']);
    assert.deepEqual(out(db, 'ADVANCE 25\nGET sesija\nEXISTS sesija\nEXPIRE trajno 5\nPERSIST trajno\nTTL trajno'),
        ['OK', '(nil)', '(integer) 0', '(integer) 1', '(integer) 1', '(integer) -1']);
});

test('hashes', () => {
    const db = new KvDatabase();
    assert.deepEqual(out(db, 'HSET user:1 ime Ana godine 30\nHGET user:1 ime\nHGETALL user:1\nHINCRBY user:1 godine 1\nHEXISTS user:1 grad\nHDEL user:1 ime\nHLEN user:1\nHKEYS user:1\nTYPE user:1'),
        ['(integer) 2', '"Ana"', '1) "ime"\n2) "Ana"\n3) "godine"\n4) "30"', '(integer) 31', '(integer) 0', '(integer) 1',
            '(integer) 1', '1) "godine"', 'hash']);
});

test('lists, sets and sorted sets', () => {
    const db = new KvDatabase();
    assert.deepEqual(out(db, 'RPUSH red a b c\nLPUSH red z\nLRANGE red 0 -1\nLPOP red\nRPOP red\nLLEN red\nLINDEX red 0\nLRANGE red 5 9'),
        ['(integer) 3', '(integer) 4', '1) "z"\n2) "a"\n3) "b"\n4) "c"', '"z"', '"c"', '(integer) 2', '"a"', '(empty array)']);
    assert.deepEqual(out(db, 'SADD s1 a b c\nSADD s1 a\nSADD s2 b c d\nSINTER s1 s2\nSDIFF s1 s2\nSISMEMBER s1 a\nSCARD s1\nSREM s1 a\nSUNION s1 s2'),
        ['(integer) 3', '(integer) 0', '(integer) 3', '1) "b"\n2) "c"', '1) "a"', '(integer) 1', '(integer) 3', '(integer) 1',
            '1) "b"\n2) "c"\n3) "d"']);
    assert.deepEqual(out(db, 'ZADD rang 100 ana 250 marko 175 jelena\nZRANGE rang 0 -1\nZREVRANGE rang 0 1 WITHSCORES\nZRANK rang ana\nZREVRANK rang ana\nZSCORE rang marko\nZINCRBY rang 100 ana\nZRANGEBYSCORE rang 150 +inf\nZCOUNT rang (175 300\nZREM rang ana\nZCARD rang'),
        ['(integer) 3', '1) "ana"\n2) "jelena"\n3) "marko"', '1) "marko"\n2) "250"\n3) "jelena"\n4) "175"', '(integer) 0', '(integer) 2',
            '"250"', '"200"', '1) "jelena"\n2) "ana"\n3) "marko"', '(integer) 2', '(integer) 1', '(integer) 2']);
});

test('errors: wrong type, unknown command, arguments; the run continues', () => {
    const db = new KvDatabase();
    assert.deepEqual(out(db, 'SET k v\nLPUSH k x\nFOO bar\nGET\nKEYS k*\nDBSIZE\nFLUSHALL\nDBSIZE'),
        ['OK', '(error) WRONGTYPE Operation against a key holding the wrong kind of value',
            "(error) ERR unknown command 'FOO', with args beginning with: 'bar'",
            "(error) ERR wrong number of arguments for 'get' command", '1) "k"', '(integer) 1', 'OK', '(integer) 0']);
    assert.deepEqual(db.describe(), []);
});
