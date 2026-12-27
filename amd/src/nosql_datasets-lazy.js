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
 * Built-in datasets of the non-relational models of DBLab: documents (MongoDB), key-value (Redis) and graph
 * (Cypher). A dataset is a script in the language of the model; a reset runs it again on an empty database.
 *
 * @module     filter_dblab/nosql_datasets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {NOSQL_DATASETS_EN} from './nosql_datasets_en-lazy';

export const NOSQL_MODELS = ['document', 'kv', 'graph'];

const DATASET_LIST = [
    {
        id: 'skola_doc',
        model: 'document',
        nameKey: 'dataset_skola_doc',
        script: `db.odeljenja.insertMany([
  {naziv: 'III-1', smer: 'Informacione tehnologije', razred: 3, razredni: 'Mira Kostic'},
  {naziv: 'III-2', smer: 'Elektrotehnicar racunara', razred: 3, razredni: 'Nenad Ilic'},
  {naziv: 'IV-1', smer: 'Informacione tehnologije', razred: 4, razredni: 'Sanja Maric'}
]);
db.ucenici.insertMany([
  {ime: 'Ana', prezime: 'Jovanovic', godiste: 2009, odeljenje: 'III-1', kontakt: {email: 'ana@skola.rs', grad: 'Beograd'},
   interesovanja: ['programiranje', 'sah'],
   ocene: [{predmet: 'Matematika', ocena: 5}, {predmet: 'Baze podataka', ocena: 5}, {predmet: 'Fizika', ocena: 4}]},
  {ime: 'Marko', prezime: 'Petrovic', godiste: 2009, odeljenje: 'III-1', kontakt: {email: 'marko@skola.rs', grad: 'Novi Sad'},
   interesovanja: ['fudbal', 'muzika'],
   ocene: [{predmet: 'Matematika', ocena: 4}, {predmet: 'Baze podataka', ocena: 4}, {predmet: 'Fizika', ocena: 5}]},
  {ime: 'Jelena', prezime: 'Nikolic', godiste: 2009, odeljenje: 'III-1', kontakt: {email: 'jelena@skola.rs', grad: 'Beograd'},
   interesovanja: ['programiranje', 'crtanje'],
   ocene: [{predmet: 'Matematika', ocena: 5}, {predmet: 'Baze podataka', ocena: 5}, {predmet: 'Fizika', ocena: 5}]},
  {ime: 'Luka', prezime: 'Stojanovic', godiste: 2009, odeljenje: 'III-2', kontakt: {email: 'luka@skola.rs', grad: 'Nis'},
   interesovanja: ['fudbal'],
   ocene: [{predmet: 'Matematika', ocena: 3}, {predmet: 'Baze podataka', ocena: 4}, {predmet: 'Fizika', ocena: 4}]},
  {ime: 'Sara', prezime: 'Ilic', godiste: 2009, odeljenje: 'III-2', kontakt: {email: 'sara@skola.rs', grad: 'Beograd'},
   interesovanja: ['muzika', 'sah', 'crtanje'],
   ocene: [{predmet: 'Matematika', ocena: 4}, {predmet: 'Baze podataka', ocena: 3}, {predmet: 'Fizika', ocena: 3}]},
  {ime: 'Nikola', prezime: 'Maric', godiste: 2008, odeljenje: 'IV-1', kontakt: {email: 'nikola@skola.rs', grad: 'Kragujevac'},
   interesovanja: ['programiranje', 'fudbal'],
   ocene: [{predmet: 'Matematika', ocena: 5}, {predmet: 'Baze podataka', ocena: 4}, {predmet: 'Fizika', ocena: 4}]},
  {ime: 'Milica', prezime: 'Kovacevic', godiste: 2008, odeljenje: 'IV-1', kontakt: {email: 'milica@skola.rs', grad: 'Novi Sad'},
   interesovanja: [],
   ocene: [{predmet: 'Matematika', ocena: 2}, {predmet: 'Baze podataka', ocena: 3}, {predmet: 'Fizika', ocena: 3}]},
  {ime: 'Vuk', prezime: 'Todorovic', godiste: 2008, odeljenje: 'IV-1', interesovanja: ['sah'],
   ocene: [{predmet: 'Matematika', ocena: 4}, {predmet: 'Baze podataka', ocena: 5}]}
]);`,
    },
    {
        id: 'prodavnica_doc',
        model: 'document',
        nameKey: 'dataset_prodavnica_doc',
        script: `db.proizvodi.insertMany([
  {sifra: 'P01', naziv: 'Laptop 15', kategorija: 'racunari', cena: 78000, zalihe: 12, oznake: ['akcija', 'novo']},
  {sifra: 'P02', naziv: 'Mis bezicni', kategorija: 'periferije', cena: 1800, zalihe: 120, oznake: ['akcija']},
  {sifra: 'P03', naziv: 'Tastatura mehanicka', kategorija: 'periferije', cena: 7200, zalihe: 35, oznake: ['gejming']},
  {sifra: 'P04', naziv: 'Monitor 27', kategorija: 'racunari', cena: 31000, zalihe: 0, oznake: ['novo']},
  {sifra: 'P05', naziv: 'USB hab', kategorija: 'periferije', cena: 1200, zalihe: 300, oznake: []},
  {sifra: 'P06', naziv: 'Slusalice', kategorija: 'audio', cena: 4500, zalihe: 60, oznake: ['akcija', 'gejming']}
]);
db.kupci.insertMany([
  {ime: 'Ana Jovanovic', grad: 'Beograd', clan: true},
  {ime: 'Marko Petrovic', grad: 'Novi Sad', clan: false},
  {ime: 'Jelena Nikolic', grad: 'Beograd', clan: true}
]);
db.porudzbine.insertMany([
  {kupac: 'Ana Jovanovic', datum: ISODate('2026-01-12'), status: 'isporuceno',
   stavke: [{sifra: 'P01', kolicina: 1, cena: 78000}, {sifra: 'P02', kolicina: 2, cena: 1800}]},
  {kupac: 'Marko Petrovic', datum: ISODate('2026-02-03'), status: 'isporuceno',
   stavke: [{sifra: 'P03', kolicina: 1, cena: 7200}]},
  {kupac: 'Jelena Nikolic', datum: ISODate('2026-02-17'), status: 'u obradi',
   stavke: [{sifra: 'P06', kolicina: 1, cena: 4500}, {sifra: 'P05', kolicina: 3, cena: 1200}]},
  {kupac: 'Ana Jovanovic', datum: ISODate('2026-03-08'), status: 'otkazano',
   stavke: [{sifra: 'P04', kolicina: 2, cena: 31000}]},
  {kupac: 'Jelena Nikolic', datum: ISODate('2026-03-21'), status: 'isporuceno',
   stavke: [{sifra: 'P02', kolicina: 1, cena: 1800}, {sifra: 'P03', kolicina: 1, cena: 7200}]}
]);`,
    },
    {
        id: 'blog_doc',
        model: 'document',
        nameKey: 'dataset_blog_doc',
        script: `db.autori.insertMany([
  {_id: 'a1', ime: 'Mira Kostic', uloga: 'urednik'},
  {_id: 'a2', ime: 'Nenad Ilic', uloga: 'autor'},
  {_id: 'a3', ime: 'Sanja Maric', uloga: 'autor'}
]);
db.clanci.insertMany([
  {naslov: 'Uvod u baze podataka', autor: 'a1', oznake: ['baze', 'pocetnici'], pregledi: 1250, objavljen: ISODate('2026-01-10'),
   komentari: [{autor: 'ana', tekst: 'Odlicno objasnjeno', ocena: 5}, {autor: 'marko', tekst: 'Moze jos primera', ocena: 3}]},
  {naslov: 'MongoDB za pocetnike', autor: 'a2',
   oznake: ['baze', 'nosql', 'mongodb'], pregledi: 890, objavljen: ISODate('2026-02-04'),
   komentari: [{autor: 'jelena', tekst: 'Super', ocena: 5}]},
  {naslov: 'Graf baze u praksi', autor: 'a3', oznake: ['baze', 'nosql', 'grafovi'], pregledi: 430, objavljen: ISODate('2026-02-20'),
   komentari: []},
  {naslov: 'Redis kes korak po korak', autor: 'a2',
   oznake: ['nosql', 'redis', 'kes'], pregledi: 2100, objavljen: ISODate('2026-03-02'),
   komentari: [{autor: 'luka', tekst: 'Korisno', ocena: 4}, {autor: 'sara', tekst: 'Hvala', ocena: 5},
     {autor: 'ana', tekst: 'Kes je zanimljiv', ocena: 4}]},
  {naslov: 'Normalizacija bez muke', autor: 'a1', oznake: ['baze', 'sql'], pregledi: 760, objavljen: ISODate('2026-03-15'),
   komentari: [{autor: 'vuk', tekst: 'Jasno', ocena: 4}]}
]);`,
    },
    {
        id: 'kes_sesije',
        model: 'kv',
        nameKey: 'dataset_kes_sesije',
        script: `SET sajt:naziv "Skolski portal"
SET sajt:poseta 1280
SET sesija:a1b2 "korisnik:1" EX 1800
SET sesija:c3d4 "korisnik:2" EX 600
HSET korisnik:1 ime Ana prezime Jovanovic uloga ucenik razred III-1
HSET korisnik:2 ime Marko prezime Petrovic uloga ucenik razred III-2
HSET korisnik:3 ime Mira prezime Kostic uloga nastavnik
RPUSH pretrage:korisnik:1 "baze podataka" "mongodb" "redis"
SADD tagovi:redis kes nosql brzina
SADD tagovi:mongodb nosql dokumenti agregacija`,
    },
    {
        id: 'rang_lista',
        model: 'kv',
        nameKey: 'dataset_rang_lista',
        script: `ZADD rezultati 4200 ana 3850 marko 5100 jelena 2900 luka 4700 sara
HSET igrac:ana ime Ana drzava RS nivo 12
HSET igrac:jelena ime Jelena drzava RS nivo 15
HSET igrac:sara ime Sara drzava HR nivo 14
SADD online ana jelena luka
SADD premium jelena sara marko
SET igra:sezona 3
SET igra:poeni_po_pobedi 25`,
    },
    {
        id: 'korpa',
        model: 'kv',
        nameKey: 'dataset_korpa',
        script: `HSET korpa:ana laptop 1 mis 2 slusalice 1
HSET korpa:marko tastatura 1
HSET cene laptop 78000 mis 1800 slusalice 4500 tastatura 7200
SADD omiljeno:ana laptop monitor slusalice
SADD omiljeno:marko tastatura slusalice
RPUSH red:isporuka narudzbina:101 narudzbina:102 narudzbina:103
SET zaliha:laptop 12
SET zaliha:mis 120
SET zaliha:slusalice 60`,
    },
    {
        id: 'drustvena_mreza',
        model: 'graph',
        nameKey: 'dataset_drustvena_mreza',
        script: `CREATE (ana:Osoba {ime: 'Ana', godine: 30}), (marko:Osoba {ime: 'Marko', godine: 25}),
  (jelena:Osoba {ime: 'Jelena', godine: 41}), (petar:Osoba {ime: 'Petar', godine: 19}),
  (sara:Osoba {ime: 'Sara', godine: 28}), (luka:Osoba {ime: 'Luka', godine: 35}),
  (bg:Grad {ime: 'Beograd'}), (ns:Grad {ime: 'Novi Sad'}), (nis:Grad {ime: 'Nis'}),
  (ana)-[:PRIJATELJ {od: 2015}]->(marko), (marko)-[:PRIJATELJ {od: 2018}]->(jelena),
  (jelena)-[:PRIJATELJ {od: 2020}]->(petar), (ana)-[:PRIJATELJ {od: 2016}]->(sara),
  (sara)-[:PRIJATELJ {od: 2019}]->(luka), (luka)-[:PRIJATELJ {od: 2021}]->(petar),
  (ana)-[:ZIVI_U]->(bg), (marko)-[:ZIVI_U]->(ns), (jelena)-[:ZIVI_U]->(bg), (petar)-[:ZIVI_U]->(nis),
  (sara)-[:ZIVI_U]->(bg), (luka)-[:ZIVI_U]->(ns)`,
    },
    {
        id: 'filmovi_graf',
        model: 'graph',
        nameKey: 'dataset_filmovi_graf',
        script: `CREATE (f1:Film {naslov: 'Matrix', godina: 1999}), (f2:Film {naslov: 'John Wick', godina: 2014}),
  (f3:Film {naslov: 'Speed', godina: 1994}), (f4:Film {naslov: 'Dosije X', godina: 1998}),
  (keanu:Osoba {ime: 'Keanu Reeves'}), (carrie:Osoba {ime: 'Carrie-Anne Moss'}),
  (sandra:Osoba {ime: 'Sandra Bullock'}), (laurence:Osoba {ime: 'Laurence Fishburne'}),
  (lana:Osoba {ime: 'Lana Wachowski'}), (jan:Osoba {ime: 'Jan de Bont'}),
  (keanu)-[:GLUMI {uloga: 'Neo'}]->(f1), (carrie)-[:GLUMI {uloga: 'Trinity'}]->(f1),
  (laurence)-[:GLUMI {uloga: 'Morpheus'}]->(f1), (keanu)-[:GLUMI {uloga: 'John Wick'}]->(f2),
  (keanu)-[:GLUMI {uloga: 'Jack Traven'}]->(f3), (sandra)-[:GLUMI {uloga: 'Annie'}]->(f3),
  (laurence)-[:GLUMI {uloga: 'Agent'}]->(f4),
  (lana)-[:REZIRAO]->(f1), (jan)-[:REZIRAO]->(f3)`,
    },
    {
        id: 'saobracaj',
        model: 'graph',
        nameKey: 'dataset_saobracaj',
        script: `CREATE (bg:Grad {ime: 'Beograd', stanovnika: 1400000}), (ns:Grad {ime: 'Novi Sad', stanovnika: 380000}),
  (nis:Grad {ime: 'Nis', stanovnika: 250000}), (kg:Grad {ime: 'Kragujevac', stanovnika: 180000}),
  (su:Grad {ime: 'Subotica', stanovnika: 105000}), (cc:Grad {ime: 'Cacak', stanovnika: 70000}),
  (bg)-[:PUT {km: 95}]->(ns), (ns)-[:PUT {km: 105}]->(su), (bg)-[:PUT {km: 140}]->(kg),
  (kg)-[:PUT {km: 140}]->(nis), (bg)-[:PUT {km: 235}]->(nis), (bg)-[:PUT {km: 145}]->(cc),
  (cc)-[:PUT {km: 75}]->(kg)`,
    },
];

export const NOSQL_DATASETS = Object.fromEntries([...DATASET_LIST, ...NOSQL_DATASETS_EN].map((d) => [d.id, d]));

/**
 * @param {string} id Dataset id
 * @returns {Object|null} The dataset, or null
 */
export const getNosqlDataset = (id) => NOSQL_DATASETS[id] || null;

/**
 * @param {string} model "document", "kv" or "graph"
 * @param {string} [lang] Language of the sample data listed first
 * @returns {Array<Object>} The datasets of the model
 */
export const listNosqlDatasets = (model, lang = 'en') => Object.values(NOSQL_DATASETS).filter((d) => d.model === model)
    .sort((a, b) => Number((a.lang || 'sr') !== lang) - Number((b.lang || 'sr') !== lang));
