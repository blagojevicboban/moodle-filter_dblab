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
 * Presets of the non-relational models of DBLab (the elective "Nerelacione baze podataka"): documents with the syntax of
 * MongoDB, key-value with the commands of Redis and graph with Cypher. The titles are texts of the language files
 * (nosqlpreset_<id>).
 *
 * @module     filter_dblab/nosql_presets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NOSQL_PRESETS_EN} from './nosql_presets_en-lazy';

export const NOSQL_PRESETS = [
    // Documents.
    {id: 'doc_find', model: 'document', dataset: 'skola_doc', text: `// Svi ucenici iz Beograda, samo ime i prezime
db.ucenici.find({'kontakt.grad': 'Beograd'}, {ime: 1, prezime: 1, _id: 0})`},
    {id: 'doc_operators', model: 'document', dataset: 'skola_doc', text: `// Ucenici rodjeni 2009. koji nisu iz odeljenja III-1
db.ucenici.find({godiste: 2009, odeljenje: {$ne: 'III-1'}})`},
    {id: 'doc_logic_sort', model: 'document', dataset: 'prodavnica_doc',
     text: `// Proizvodi jeftiniji od 5000 ili sa oznakom 'novo', od najjeftinijeg
db.proizvodi.find({$or: [{cena: {$lt: 5000}}, {oznake: 'novo'}]}, {naziv: 1, cena: 1, _id: 0}).sort({cena: 1})`},
    {id: 'doc_arrays', model: 'document', dataset: 'skola_doc',
     text: `// Ucenici koji imaju peticu iz Matematike (elemMatch) i interesovanje 'sah'
db.ucenici.find({
  ocene: {$elemMatch: {predmet: 'Matematika', ocena: 5}},
  interesovanja: 'sah'
}, {ime: 1, prezime: 1, _id: 0})`},
    {id: 'doc_missing', model: 'document', dataset: 'skola_doc',
     text: `// Ucenici bez polja kontakt (dokumenti ne moraju imati iste kljuceve)
db.ucenici.find({kontakt: {$exists: false}}, {ime: 1, prezime: 1, _id: 0})`},
    {id: 'doc_insert', model: 'document', dataset: 'skola_doc', text: `// Dodavanje dokumenata sa ugnjezdenim poljima i nizom
db.ucenici.insertOne({
  ime: 'Dragana', prezime: 'Savic', godiste: 2009, odeljenje: 'III-2',
  kontakt: {email: 'dragana@skola.rs', grad: 'Beograd'},
  interesovanja: ['robotika'], ocene: []
})
db.ucenici.countDocuments({odeljenje: 'III-2'})`},
    {id: 'doc_update', model: 'document', dataset: 'prodavnica_doc',
     text: `// Smanjenje cene za 10% proizvodima na akciji, pa dodavanje oznake
db.proizvodi.updateMany({oznake: 'akcija'}, {$mul: {cena: 0.9}, $addToSet: {oznake: 'snizeno'}})
db.proizvodi.find({oznake: 'snizeno'}, {naziv: 1, cena: 1, _id: 0})`},
    {id: 'doc_delete', model: 'document', dataset: 'prodavnica_doc', text: `// Brisanje otkazanih porudzbina
db.porudzbine.deleteMany({status: 'otkazano'})
db.porudzbine.countDocuments()`},
    {id: 'doc_group', model: 'document', dataset: 'prodavnica_doc', text: `// Broj porudzbina po statusu (kao GROUP BY)
db.porudzbine.aggregate([
  {$group: {_id: '$status', broj: {$sum: 1}}},
  {$sort: {broj: -1}}
])`},
    {id: 'doc_unwind', model: 'document', dataset: 'prodavnica_doc',
     text: `// Prihod po proizvodu: stavke porudzbina se razvijaju u zasebne dokumente
db.porudzbine.aggregate([
  {$match: {status: {$ne: 'otkazano'}}},
  {$unwind: '$stavke'},
  {$group: {_id: '$stavke.sifra', prihod: {$sum: {$multiply: ['$stavke.kolicina', '$stavke.cena']}}}},
  {$sort: {prihod: -1}}
])`},
    {id: 'doc_lookup', model: 'document', dataset: 'blog_doc', text: `// Clanci sa imenom autora ($lookup je ekvivalent JOIN-a)
db.clanci.aggregate([
  {$lookup: {from: 'autori', localField: 'autor', foreignField: '_id', as: 'autor_dok'}},
  {$project: {_id: 0, naslov: 1, autor: {$arrayElemAt: ['$autor_dok.ime', 0]}, pregledi: 1}},
  {$sort: {pregledi: -1}}
])`},
    {id: 'doc_average', model: 'document', dataset: 'skola_doc', text: `// Prosek ocena svakog ucenika i odeljenja
db.ucenici.aggregate([
  {$project: {_id: 0, ime: 1, odeljenje: 1, prosek: {$avg: '$ocene.ocena'}}},
  {$group: {_id: '$odeljenje', prosek: {$avg: '$prosek'}, ucenika: {$sum: 1}}},
  {$sort: {_id: 1}}
])`},
    {id: 'doc_tags', model: 'document', dataset: 'blog_doc', text: `// Koliko clanaka ima svaka oznaka i koji su prosecni pregledi
db.clanci.aggregate([
  {$unwind: '$oznake'},
  {$group: {_id: '$oznake', clanaka: {$sum: 1}, prosecni_pregledi: {$avg: '$pregledi'}}},
  {$sort: {clanaka: -1, _id: 1}}
])`},
    {id: 'doc_index', model: 'document', dataset: 'blog_doc', text: `// Jedinstven indeks: dva clanka ne mogu imati isti naslov
db.clanci.createIndex({naslov: 1}, {unique: true})
db.clanci.insertOne({naslov: 'Redis kes korak po korak', autor: 'a1', pregledi: 0})`},

    // Key-value.
    {id: 'kv_strings', model: 'kv', dataset: 'kes_sesije', text: `# Stringovi i brojaci
GET sajt:naziv
INCR sajt:poseta
INCRBY sajt:poseta 10
GET sajt:poseta
SET kratko "otisce" EX 30
TTL kratko`},
    {id: 'kv_expire', model: 'kv', dataset: 'kes_sesije', text: `# Kljucevi koji isticu: sesija traje 600 sekundi
TTL sesija:c3d4
ADVANCE 700
GET sesija:c3d4
EXISTS sesija:c3d4
TTL sesija:a1b2`},
    {id: 'kv_hash', model: 'kv', dataset: 'kes_sesije', text: `# Hes: jedan kljuc, vise polja (kao red tabele)
HGETALL korisnik:1
HGET korisnik:1 ime
HSET korisnik:1 poslednji_login "2026-03-21"
HKEYS korisnik:1
HLEN korisnik:1`},
    {id: 'kv_lists', model: 'kv', dataset: 'kes_sesije', text: `# Liste: poslednje pretrage i red cekanja
LRANGE pretrage:korisnik:1 0 -1
RPUSH pretrage:korisnik:1 "nosql"
LPOP pretrage:korisnik:1
LLEN pretrage:korisnik:1`},
    {id: 'kv_sets', model: 'kv', dataset: 'kes_sesije', text: `# Skupovi: preseci i unije
SMEMBERS tagovi:redis
SINTER tagovi:redis tagovi:mongodb
SUNION tagovi:redis tagovi:mongodb
SISMEMBER tagovi:redis kes`},
    {id: 'kv_leaderboard', model: 'kv', dataset: 'rang_lista', text: `# Rang lista: sortirani skup
ZREVRANGE rezultati 0 2 WITHSCORES
ZRANK rezultati luka
ZINCRBY rezultati 25 luka
ZREVRANK rezultati luka
ZRANGEBYSCORE rezultati 4000 +inf WITHSCORES`},
    {id: 'kv_online', model: 'kv', dataset: 'rang_lista',
     text: `# Ko je online i premium? (SINTER), ko je online a nije premium? (SDIFF)
SINTER online premium
SDIFF online premium
SCARD online`},
    {id: 'kv_cart', model: 'kv', dataset: 'korpa', text: `# Korpa u hesu, uvecanje kolicine i brisanje stavke
HGETALL korpa:ana
HINCRBY korpa:ana mis 1
HDEL korpa:ana slusalice
HGETALL korpa:ana
DECR zaliha:mis`},

    // Graph.
    {id: 'graph_match', model: 'graph', dataset: 'drustvena_mreza', text: `// Svi ljudi stariji od 28 godina
MATCH (p:Osoba)
WHERE p.godine > 28
RETURN p.ime AS ime, p.godine AS godine
ORDER BY godine DESC`},
    {id: 'graph_rel', model: 'graph', dataset: 'drustvena_mreza', text: `// Ko je prijatelj sa kim i od koje godine
MATCH (a:Osoba)-[r:PRIJATELJ]->(b:Osoba)
RETURN a.ime AS od, b.ime AS prema, r.od AS od_godine
ORDER BY od_godine`},
    {id: 'graph_city', model: 'graph', dataset: 'drustvena_mreza', text: `// Broj ljudi po gradu
MATCH (p:Osoba)-[:ZIVI_U]->(g:Grad)
RETURN g.ime AS grad, count(p) AS ljudi, collect(p.ime) AS imena
ORDER BY ljudi DESC`},
    {id: 'graph_fof', model: 'graph', dataset: 'drustvena_mreza',
     text: `// Prijatelji prijatelja Ane (dva koraka), bez nje same i bez njenih direktnih prijatelja
MATCH (a:Osoba {ime: 'Ana'})-[:PRIJATELJ]-()-[:PRIJATELJ]-(fof:Osoba)
WHERE fof <> a AND NOT (fof.ime IN ['Marko', 'Sara'])
RETURN DISTINCT fof.ime AS predlog`},
    {id: 'graph_path', model: 'graph', dataset: 'drustvena_mreza',
     text: `// Svi koje Ana moze da dosegne preko lanca prijatelja do 4 koraka
MATCH (a:Osoba {ime: 'Ana'})-[:PRIJATELJ*1..4]->(x:Osoba)
RETURN x.ime AS osoba, count(*) AS puteva
ORDER BY puteva DESC, osoba`},
    {id: 'graph_create', model: 'graph', dataset: 'drustvena_mreza', text: `// Nova osoba i prijateljstvo sa Petrom
CREATE (n:Osoba {ime: 'Vuk', godine: 22})
WITH n
MATCH (p:Osoba {ime: 'Petar'})
CREATE (n)-[:PRIJATELJ {od: 2026}]->(p)
RETURN n.ime, p.ime`},
    {id: 'graph_movies', model: 'graph', dataset: 'filmovi_graf',
     text: `// Glumci koji su zajedno igrali u istom filmu (iste ekipe u Matrixu)
MATCH (a:Osoba)-[:GLUMI]->(f:Film)<-[:GLUMI]-(b:Osoba)
WHERE a.ime < b.ime
RETURN f.naslov AS film, a.ime AS prvi, b.ime AS drugi
ORDER BY film, prvi`},
    {id: 'graph_roads', model: 'graph', dataset: 'saobracaj',
     text: `// Putevi izmedju gradova duzi od 100 km (put moze da se vozi u oba smera)
MATCH (a:Grad)-[r:PUT]-(b:Grad)
WHERE r.km > 100 AND a.ime < b.ime
RETURN a.ime AS grad_a, b.ime AS grad_b, r.km AS km
ORDER BY km DESC`},
];

NOSQL_PRESETS.push(...NOSQL_PRESETS_EN);

/**
 * @param {string} id Preset id
 * @returns {Object|null} The preset, or null
 */
export const getNosqlPreset = (id) => NOSQL_PRESETS.find((p) => p.id === id) || null;

/**
 * @param {string} model "document", "kv" or "graph"
 * @param {string} [lang] "en" or "sr", or nothing for both
 * @returns {Array<Object>} The presets of the model
 */
export const nosqlPresetsOf = (model, lang = null) => NOSQL_PRESETS
    .filter((p) => p.model === model && (!lang || (p.lang || 'sr') === lang));

/**
 * @param {string} id Preset id
 * @returns {string} Key of the language string with the title
 */
export const nosqlPresetTitleKey = (id) => `nosqlpreset_${id.replace(/^en_/, '')}`;
