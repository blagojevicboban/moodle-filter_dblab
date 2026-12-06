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
 * Curriculum-aligned SQLite lab presets for DBLab.
 *
 * @module     filter_dblab/presets
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const PRESETS = [
    {
        id: 'skola_select_where',
        dataset: 'skola',
        title: '01. SELECT, WHERE & ORDER BY (Odlicni ucenici)',
        sql: `-- Prikazi ime, prezime i prosek ucenika sa prosekom >= 4.50, opadajuce
SELECT ime, prezime, prosek
FROM ucenici
WHERE prosek >= 4.50
ORDER BY prosek DESC;`,
    },
    {
        id: 'skola_like_between',
        dataset: 'skola',
        title: '02. LIKE, BETWEEN & IN',
        sql: `-- Ucenici cije prezime zavrsava na 'vic' i rodjeni su 2008-2009
SELECT ime, prezime, godiste, prosek
FROM ucenici
WHERE prezime LIKE '%vic'
  AND godiste BETWEEN 2008 AND 2009;`,
    },
    {
        id: 'skola_aggregates',
        dataset: 'skola',
        title: '03. Agregatne funkcije (COUNT, AVG, MIN, MAX)',
        sql: `-- Statistika proseka svih ucenika
SELECT
    COUNT(*) AS broj_ucenika,
    ROUND(AVG(prosek), 2) AS srednji_prosek,
    MIN(prosek) AS min_prosek,
    MAX(prosek) AS max_prosek
FROM ucenici;`,
    },
    {
        id: 'skola_group_having',
        dataset: 'skola',
        title: '04. GROUP BY & HAVING (Prosek po odeljenju)',
        sql: `-- Odeljenja sa prosecnom ocenom ucenika iznad 4.30
SELECT o.naziv AS odeljenje, COUNT(u.id) AS broj, ROUND(AVG(u.prosek), 2) AS prosek
FROM odeljenja o
JOIN ucenici u ON u.odeljenje_id = o.id
GROUP BY o.id, o.naziv
HAVING AVG(u.prosek) > 4.30
ORDER BY prosek DESC;`,
    },
    {
        id: 'skola_multi_join',
        dataset: 'skola',
        title: '05. Visestruki JOIN (Ocene ucenika po predmetima)',
        sql: `-- Prikazi ucenika, predmet i ocenu
SELECT u.ime || ' ' || u.prezime AS ucenik, p.naziv AS predmet, o.ocena, o.datum
FROM ocene o
JOIN ucenici u ON u.id = o.ucenik_id
JOIN predmeti p ON p.id = o.predmet_id
ORDER BY u.prezime, p.naziv;`,
    },
    {
        id: 'biblioteka_left_join',
        dataset: 'biblioteka',
        title: '06. LEFT JOIN & IS NULL (Aktivne pozajmice)',
        sql: `-- Sve knjige i aktivne (nevraecene) pozajmice
SELECT k.naslov, a.ime AS autor, c.ime AS clan, p.datum_pozajmice
FROM knjige k
JOIN autori a ON a.id = k.autor_id
LEFT JOIN pozajmice p ON p.knjiga_id = k.id AND p.datum_vracanja IS NULL
LEFT JOIN clanovi c ON c.id = p.clan_id
ORDER BY k.naslov;`,
    },
    {
        id: 'prodavnica_revenue',
        dataset: 'prodavnica',
        title: '07. Racunanje vrednosti porudzbina (SUM + JOIN)',
        sql: `-- Ukupna potrosnja po kupcu
SELECT k.ime, k.grad, SUM(s.kolicina * s.cena_po_komadu) AS ukupno_rsd
FROM kupci k
JOIN porudzbine p ON p.kupac_id = k.id
JOIN stavke s ON s.porudzbina_id = p.id
GROUP BY k.id, k.ime, k.grad
ORDER BY ukupno_rsd DESC;`,
    },
    {
        id: 'kompanija_self_join',
        dataset: 'kompanija',
        title: '08. Self-JOIN (Zaposleni i njihovi menadzeri)',
        sql: `-- Svaki zaposleni sa imenom svog nadredjenog
SELECT z.ime AS zaposleni, z.pozicija, COALESCE(m.ime, 'Nema') AS menadzer
FROM zaposleni z
LEFT JOIN zaposleni m ON m.id = z.menadzer_id
ORDER BY z.id;`,
    },
    {
        id: 'kompanija_subquery',
        dataset: 'kompanija',
        title: '09. Podupit (Plate iznad proseka kompanije)',
        sql: `-- Zaposleni sa platom vecom od prosecne plate
SELECT ime, pozicija, plata
FROM zaposleni
WHERE plata > (SELECT AVG(plata) FROM zaposleni)
ORDER BY plata DESC;`,
    },
    {
        id: 'filmovi_top_rated',
        dataset: 'filmovi',
        title: '10. Filtriranje i sortiranje filmova (LIMIT)',
        sql: `-- Top 3 najbolje ocenjena filma
SELECT f.naslov, f.godina, f.ocena, r.ime AS reditelj
FROM filmovi f
JOIN reditelji r ON r.id = f.reditelj_id
ORDER BY f.ocena DESC, f.godina DESC
LIMIT 3;`,
    },
    {
        id: 'bolnica_union',
        dataset: 'bolnica',
        title: '11. UNION (Lista lekara i pacijenata)',
        sql: `-- Jedinstvena lista osoba u bolnici sa ulogom
SELECT ime, 'Lekar' AS uloga FROM lekari
UNION ALL
SELECT ime, 'Pacijent' AS uloga FROM pacijenti
ORDER BY uloga, ime;`,
    },
    {
        id: 'prodavnica_dml_insert',
        dataset: 'prodavnica',
        title: '12. INSERT & UPDATE (Dodavanje proizvoda i popust)',
        sql: `-- Dodaj novi proizvod i primeni 10% popusta na periferije
INSERT INTO proizvodi (naziv, kategorija, cena, zaliha)
VALUES ('Web kamera HD', 'Periferije', 5400, 15);

UPDATE proizvodi
SET cena = ROUND(cena * 0.9, 2)
WHERE kategorija = 'Periferije';

SELECT * FROM proizvodi ORDER BY kategorija, naziv;`,
    },
    {
        id: 'skola_dml_delete',
        dataset: 'skola',
        title: '13. DELETE sa WHERE uslovom',
        sql: `-- Obrisi sve ocene manje od 4 i proveri preostale
DELETE FROM ocene WHERE ocena < 4;
SELECT COUNT(*) AS preostale_ocene FROM ocene;`,
    },
    {
        id: 'skola_ddl_create',
        dataset: 'skola',
        title: '14. CREATE TABLE sa PK, FK i CHECK',
        sql: `-- Napravi tabelu sekcije povezanu sa ucenicima
CREATE TABLE sekcije (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    naziv TEXT NOT NULL UNIQUE,
    vodja_id INTEGER NOT NULL,
    max_clanova INTEGER NOT NULL CHECK (max_clanova BETWEEN 5 AND 50),
    FOREIGN KEY (vodja_id) REFERENCES ucenici(id)
);

INSERT INTO sekcije (naziv, vodja_id, max_clanova) VALUES ('Robotika', 1, 20);
SELECT * FROM sekcije;`,
    },
    {
        id: 'prodavnica_view',
        dataset: 'prodavnica',
        title: '15. CREATE VIEW (Pregled prometa po kategorijama)',
        sql: `-- Kreiraj pogled za promet po kategoriji proizvoda
CREATE VIEW v_promet_kategorija AS
SELECT pr.kategorija, SUM(s.kolicina) AS prodato_kom, SUM(s.kolicina * s.cena_po_komadu) AS promet
FROM stavke s
JOIN proizvodi pr ON pr.id = s.proizvod_id
GROUP BY pr.kategorija;

SELECT * FROM v_promet_kategorija ORDER BY promet DESC;`,
    },
    {
        id: 'skola_case_when',
        dataset: 'skola',
        title: '16. CASE WHEN (Klasifikacija uspeha ucenika)',
        sql: `-- Dodeli opisni uspeh na osnovu proseka
SELECT ime, prezime, prosek,
    CASE
        WHEN prosek >= 4.50 THEN 'Odlican'
        WHEN prosek >= 3.50 THEN 'Vrlo dobar'
        ELSE 'Dobar'
    END AS uspeh
FROM ucenici
ORDER BY prosek DESC;`,
    },
    {
        id: 'prodavnica_distinct',
        dataset: 'prodavnica',
        title: '17. DISTINCT & COUNT(DISTINCT) (Gradovi kupaca)',
        sql: `-- Jedinstveni gradovi kupaca i broj kupaca po gradu
SELECT grad, COUNT(*) AS broj_kupaca
FROM kupci
GROUP BY grad
ORDER BY broj_kupaca DESC, grad;`,
    },
    {
        id: 'kompanija_correlated',
        dataset: 'kompanija',
        title: '18. Korelisani podupit (Najveca plata po sektoru)',
        sql: `-- Zaposleni sa najvecom platom u svom sektoru
SELECT z.ime, s.naziv AS sektor, z.plata
FROM zaposleni z
JOIN sektori s ON s.id = z.sektor_id
WHERE z.plata = (
    SELECT MAX(z2.plata) FROM zaposleni z2 WHERE z2.sektor_id = z.sektor_id
)
ORDER BY z.plata DESC;`,
    },
    {
        id: 'prodavnica_not_exists',
        dataset: 'prodavnica',
        title: '19. NOT EXISTS (Kupci bez porudzbina)',
        sql: `-- Pronadji kupce koji jos nisu napravili nijednu porudzbinu
SELECT k.ime, k.grad, k.email
FROM kupci k
WHERE NOT EXISTS (
    SELECT 1 FROM porudzbine p WHERE p.kupac_id = k.id
);`,
    },
    {
        id: 'skola_window_rank',
        dataset: 'skola',
        title: '20. Window funkcija RANK() (Rang ucenika u odeljenju)',
        sql: `-- Rangiraj ucenike po proseku unutar svakog odeljenja
SELECT o.naziv AS odeljenje, u.ime, u.prezime, u.prosek,
    RANK() OVER (PARTITION BY u.odeljenje_id ORDER BY u.prosek DESC) AS rang
FROM ucenici u
JOIN odeljenja o ON o.id = u.odeljenje_id
ORDER BY o.naziv, rang;`,
    },
    {
        id: 'kompanija_cte',
        dataset: 'kompanija',
        title: '21. CTE (WITH) — Budzet projekata i plate po sektoru',
        sql: `-- Uporedi ukupan budzet projekata i zbir plata po sektoru
WITH plate_po_sektoru AS (
    SELECT sektor_id, COUNT(*) AS broj_zaposlenih, SUM(plata) AS ukupne_plate
    FROM zaposleni
    GROUP BY sektor_id
)
SELECT s.naziv AS sektor, ps.broj_zaposlenih, ps.ukupne_plate,
    COALESCE(SUM(p.budzet), 0) AS budzet_projekata
FROM sektori s
JOIN plate_po_sektoru ps ON ps.sektor_id = s.id
LEFT JOIN projekti p ON p.sektor_id = s.id
GROUP BY s.id, s.naziv, ps.broj_zaposlenih, ps.ukupne_plate;`,
    },
    {
        id: 'bolnica_dates',
        dataset: 'bolnica',
        title: '22. Datumski upiti — strftime (Pregledi po mesecu)',
        sql: `-- Broj pregleda i prihod po mesecu
SELECT strftime('%Y-%m', datum) AS mesec, COUNT(*) AS broj_pregleda, SUM(cena) AS prihod
FROM pregledi
GROUP BY mesec
ORDER BY mesec;`,
    },
    {
        id: 'biblioteka_stats',
        dataset: 'biblioteka',
        title: '23. Najpopularnije knjige (JOIN + GROUP BY + COUNT)',
        sql: `-- Broj pozajmica po knjizi (ukljucujuci knjige bez pozajmica)
SELECT k.naslov, a.ime AS autor, COUNT(p.id) AS broj_pozajmica
FROM knjige k
JOIN autori a ON a.id = k.autor_id
LEFT JOIN pozajmice p ON p.knjiga_id = k.id
GROUP BY k.id, k.naslov, a.ime
ORDER BY broj_pozajmica DESC, k.naslov;`,
    },
    {
        id: 'prodavnica_alter_table',
        dataset: 'prodavnica',
        title: '24. ALTER TABLE ADD COLUMN & UPDATE',
        sql: `-- Dodaj kolonu popust_pct i postavi 15% za kategoriju Monitori
ALTER TABLE proizvodi ADD COLUMN popust_pct INTEGER NOT NULL DEFAULT 0;
UPDATE proizvodi SET popust_pct = 15 WHERE kategorija = 'Monitori';
SELECT naziv, kategorija, cena, popust_pct FROM proizvodi;`,
    },
    {
        id: 'skola_normalization_3nf',
        dataset: 'skola',
        title: '25. Normalizacija (3NF) — Smerovi kao zasebna tabela',
        sql: `-- Izdvoji jedinstvene smerove u zasebnu tabelu (3NF demonstracija)
CREATE TABLE smerovi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    naziv TEXT NOT NULL UNIQUE
);

INSERT INTO smerovi (naziv)
SELECT DISTINCT smer FROM odeljenja ORDER BY smer;

SELECT * FROM smerovi;`,
    },
    {
        id: 'prodavnica_indexes_plan',
        dataset: 'prodavnica',
        title: '26. Indeksi i plan upita (EXPLAIN QUERY PLAN)',
        sql: `-- Klikni "Plan upita": isti upit pre i posle indeksa
SELECT * FROM proizvodi WHERE kategorija = 'Periferije';

CREATE INDEX idx_kategorija_cena ON proizvodi (kategorija, cena);

SELECT * FROM proizvodi WHERE kategorija = 'Periferije';

-- Slozeni indeks (kategorija, cena) ne pomaze uslovu samo po drugoj koloni
SELECT * FROM proizvodi WHERE cena > 5000;`,
    },
    {
        id: 'prodavnica_trigger_audit',
        dataset: 'prodavnica',
        title: '27. Okidac: dnevnik izmena cena (AFTER UPDATE)',
        sql: `-- Svaka promena cene upisuje se u dnevnik
CREATE TABLE dnevnik_cena (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    proizvod_id INTEGER NOT NULL,
    stara_cena REAL NOT NULL,
    nova_cena REAL NOT NULL,
    vreme TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_cena AFTER UPDATE OF cena ON proizvodi
WHEN OLD.cena <> NEW.cena
BEGIN
    INSERT INTO dnevnik_cena (proizvod_id, stara_cena, nova_cena)
    VALUES (OLD.id, OLD.cena, NEW.cena);
END;

UPDATE proizvodi SET cena = cena * 1.1 WHERE kategorija = 'Periferije';
SELECT * FROM dnevnik_cena;`,
    },
    {
        id: 'prodavnica_trigger_integrity',
        dataset: 'prodavnica',
        title: '28. Okidaci: kontrola zalihe pri narudzbi (RAISE)',
        sql: `-- Ne moze se naruciti vise nego sto ima: to CHECK ne moze da proveri
CREATE TRIGGER trg_provera_zalihe BEFORE INSERT ON stavke
WHEN NEW.kolicina > (SELECT zaliha FROM proizvodi WHERE id = NEW.proizvod_id)
BEGIN
    SELECT RAISE(ABORT, 'Nema dovoljno proizvoda na zalihi');
END;

-- Posle upisa stavke zaliha se smanjuje
CREATE TRIGGER trg_skini_zalihu AFTER INSERT ON stavke
BEGIN
    UPDATE proizvodi SET zaliha = zaliha - NEW.kolicina WHERE id = NEW.proizvod_id;
END;

INSERT INTO stavke (porudzbina_id, proizvod_id, kolicina, cena_po_komadu) VALUES (4, 1, 2, 78000);
SELECT id, naziv, zaliha FROM proizvodi WHERE id = 1;

-- Ukloni komentar i pokreni: okidac prekida naredbu
-- INSERT INTO stavke (porudzbina_id, proizvod_id, kolicina, cena_po_komadu) VALUES (4, 1, 100, 78000);`,
    },
    {
        id: 'skola_view_instead_of',
        dataset: 'skola',
        title: '29. Azuriranje kroz pogled (INSTEAD OF okidac)',
        sql: `-- Pogled u SQLite-u se ne moze menjati bez INSTEAD OF okidaca
CREATE VIEW v_ucenici AS
SELECT id, ime, prezime, prosek FROM ucenici;

CREATE TRIGGER trg_v_ucenici INSTEAD OF UPDATE OF prosek ON v_ucenici
BEGIN
    UPDATE ucenici SET prosek = NEW.prosek WHERE id = OLD.id;
END;

UPDATE v_ucenici SET prosek = 5.00 WHERE id = 1;
SELECT * FROM v_ucenici WHERE id = 1;`,
    },
    {
        id: 'skola_transactions_bank',
        dataset: 'skola',
        title: '30. Transakcije: prenos novca, SAVEPOINT i dve sesije',
        sql: `CREATE TABLE racuni (
    id INTEGER PRIMARY KEY,
    vlasnik TEXT NOT NULL,
    stanje INTEGER NOT NULL CHECK (stanje >= 0)
);
INSERT INTO racuni VALUES (1, 'Ana', 1000), (2, 'Marko', 500);

-- Prenos 300 dinara: obe izmene ili nijedna
BEGIN;
UPDATE racuni SET stanje = stanje - 300 WHERE id = 1;
UPDATE racuni SET stanje = stanje + 300 WHERE id = 2;
COMMIT;

-- Greska usred prenosa: vracanje na tacku cuvanja, pa ponistavanje
BEGIN;
UPDATE racuni SET stanje = stanje - 100 WHERE id = 1;
SAVEPOINT pre_uplate;
UPDATE racuni SET stanje = stanje + 999 WHERE id = 2;
ROLLBACK TO pre_uplate;
ROLLBACK;

SELECT * FROM racuni;

-- Probaj: ukljuci "Druga sesija". U sesiji A pokreni BEGIN; i UPDATE bez COMMIT,
-- pa u sesiji B procitaj tabelu (vidi staro stanje) i pokusaj da je izmenis (zakljucana).`,
    },
    {
        id: 'biblioteka_backup_restore',
        dataset: 'biblioteka',
        title: '31. Rezervna kopija i oporavak baze',
        // The student takes the copy first, so choosing the preset does not run it.
        manual: true,
        sql: `-- 1. Otvori "Rezervna kopija" i izvezi bazu (SQL ili .sqlite)
-- 2. Pokreni ove naredbe: sadrzaj tabele je izgubljen
DELETE FROM pozajmice;
SELECT COUNT(*) AS preostalo_pozajmica FROM pozajmice;
-- 3. Uvezi kopiju i proveri da su pozajmice vracene`,
    },
    {
        id: 'prodavnica_except_minus',
        dataset: 'prodavnica',
        title: '32. EXCEPT (u Oracle-u: MINUS)',
        sql: `-- Kupci bez porudzbina: svi kupci minus oni koji su porucivali
-- SQLite, SQL Server i PostgreSQL pisu EXCEPT; Oracle pise MINUS
SELECT id FROM kupci
EXCEPT
SELECT kupac_id FROM porudzbine;`,
    },
    {
        id: 'bolnica_intersect',
        dataset: 'bolnica',
        title: '33. INTERSECT (Pacijenti kod dva lekara)',
        sql: `-- Pacijenti koji su bili i kod lekara 1 i kod lekara 3
SELECT pacijent_id FROM pregledi WHERE lekar_id = 1
INTERSECT
SELECT pacijent_id FROM pregledi WHERE lekar_id = 3;`,
    },
    {
        id: 'biblioteka_right_full_join',
        dataset: 'biblioteka',
        title: '34. RIGHT i FULL OUTER JOIN',
        sql: `-- RIGHT JOIN zadrzava sve redove desne tabele: i clanove bez pozajmica
SELECT p.id AS pozajmica, c.ime AS clan
FROM pozajmice p
RIGHT JOIN clanovi c ON c.id = p.clan_id;

-- FULL OUTER JOIN zadrzava redove obe strane
SELECT k.naslov, p.id AS pozajmica
FROM knjige k
FULL OUTER JOIN pozajmice p ON p.knjiga_id = k.id;`,
    },
    {
        id: 'prodavnica_insert_select',
        dataset: 'prodavnica',
        title: '35. INSERT ... SELECT (Arhiva skupih proizvoda)',
        sql: `-- Prepisi rezultat upita u drugu tabelu
CREATE TABLE skupi_proizvodi (naziv TEXT NOT NULL, cena REAL NOT NULL);

INSERT INTO skupi_proizvodi (naziv, cena)
SELECT naziv, cena FROM proizvodi WHERE cena > 10000;

SELECT * FROM skupi_proizvodi ORDER BY cena DESC;`,
    },
    {
        id: 'ra_basics',
        dataset: 'skola',
        language: 'ra',
        title: '36. Relaciona algebra: selekcija, projekcija i razlika',
        sql: `-- Selekcija σ bira redove, projekcija π bira kolone
π[ime, prezime](σ[prosek > 4.5 ∧ godiste = 2009](ucenici));

-- Razlika: ucenici bez ijedne petice
π[id](ucenici) − π[ucenik_id](σ[ocena = 5](ocene))`,
    },
    {
        id: 'ra_join',
        dataset: 'skola',
        language: 'ra',
        title: '37. Relaciona algebra: spojevi, preimenovanje i deljenje',
        sql: `-- Spoj po uslovu
π[ime, prezime, naziv](ucenici ⋈[odeljenje_id = odeljenja.id] odeljenja);

-- Prirodni spoj ide po istim imenima kolona, pa ρ preimenuje id u ucenik_id
π[prezime, ocena](ocene ⋈ ρ[id -> ucenik_id](π[id, prezime](ucenici)));

-- Deljenje: ucenici koji imaju ocenu iz oba navedena predmeta
π[ucenik_id, predmet_id](ocene)
    ÷ ρ[id -> predmet_id](π[id](σ[naziv IN ('Baze podataka', 'Web programiranje')](predmeti)))`,
    },
    {
        id: 'fd_closure',
        dataset: 'skola',
        language: 'fd',
        title: '38. Funkcionalne zavisnosti: zatvorenje i kljucevi',
        sql: `-- Prvi red je relacija, a ostali su funkcionalne zavisnosti
Upis(ucenik, predmet, nastavnik, kabinet, ocena)
ucenik, predmet -> ocena
predmet -> nastavnik
nastavnik -> kabinet

-- Zatvorenje skupa atributa
closure: predmet
closure: ucenik, predmet`,
    },
    {
        id: 'normalize_to_3nf',
        dataset: 'skola',
        language: 'fd',
        title: '39. Normalizacija do 3NF sa proverom dekompozicije',
        sql: `-- Nastavak preseta 25: ucenik i podaci o odeljenju u jednoj tabeli
Upisi(ucenik_id, ime, odeljenje_id, naziv, smer, razred)
ucenik_id -> ime, odeljenje_id
odeljenje_id -> naziv, smer, razred
naziv -> odeljenje_id

-- Napisi svoju dekompoziciju i proveri je
decomposition: R1(ucenik_id, ime, odeljenje_id); R2(odeljenje_id, naziv, smer, razred)`,
    },
];

const at = (name, extra = {}) => ({name, ...extra});

/**
 * A preset of the conceptual ER editor: the task and a model which solves it (to study, or to copy as the reference of
 * a question of the type er_model).
 *
 * @param {string} id
 * @param {string} dataset The business the task is about
 * @param {string} title
 * @param {string} task
 * @param {Object} model
 * @returns {Object}
 */
const erPreset = (id, dataset, title, task, model) => ({id, dataset, language: 'er', title, task,
    model: {schema: 'er-v1', relationships: [], generalizations: [], ...model}});

PRESETS.push(
    erPreset('er_entity_attributes', 'skola', '40. ER: entitet, atribut, kljuc i instanca',
        'Skola cuva podatke o ucenicima: JMBG (jedinstven), ime, prezime, adresu (ulica i grad), broj telefona (ucenik moze '
        + 'imati vise brojeva) i starost, koja se racuna iz datuma rodjenja. Nacrtaj entitet Ucenik sa atributima: kljucni, '
        + 'slozeni, viseznacni i izvedeni.',
        {entities: [{id: 'u', name: 'Ucenik', attributes: [at('jmbg', {key: true}), at('ime'), at('prezime'),
            at('datum_rodjenja', {type: 'DATE'}), at('adresa', {components: [{name: 'ulica'}, {name: 'grad'}]}),
            at('telefon', {multi: true}), at('starost', {derived: true})]}]}),
    erPreset('er_one_to_many', 'skola', '41. ER: veza 1:N (ucenik i odeljenje)',
        'Svaki ucenik pripada tacno jednom odeljenju, a u odeljenju je vise ucenika. Nacrtaj entitete Odeljenje i Ucenik i vezu '
        + '"pripada"; oznaci kardinalnost i obavezno ucesce ucenika.',
        {entities: [
            {id: 'o', name: 'Odeljenje', attributes: [at('id', {key: true, type: 'INTEGER'}), at('naziv')]},
            {id: 'u', name: 'Ucenik', attributes: [at('jmbg', {key: true}), at('ime'), at('prezime')]}],
        relationships: [{id: 'r1', name: 'pripada', ends: [{entity: 'u', card: 'N', total: true}, {entity: 'o', card: '1'}],
            attributes: []}]}),
    erPreset('er_one_to_one', 'skola', '42. ER: veza 1:1 (odeljenje i razredni starestina)',
        'Svako odeljenje ima tacno jednog razrednog starestinu, a nastavnik moze biti razredni starestina najvise jednom '
        + 'odeljenju. Nacrtaj vezu 1:1; nije svaki nastavnik razredni starestina.',
        {entities: [
            {id: 'o', name: 'Odeljenje', attributes: [at('id', {key: true, type: 'INTEGER'}), at('naziv')]},
            {id: 'n', name: 'Nastavnik', attributes: [at('id', {key: true, type: 'INTEGER'}), at('ime'), at('prezime')]}],
        relationships: [{id: 'r1', name: 'vodi', ends: [{entity: 'o', card: '1', total: true}, {entity: 'n', card: '1'}],
            attributes: []}]}),
    erPreset('er_many_to_many', 'biblioteka', '43. ER: veza M:N (clan i knjiga)',
        'Clan biblioteke moze pozajmiti vise knjiga, a knjiga moze biti pozajmljena vise puta. Za svaku pozajmicu cuva se datum '
        + 'pozajmice. Nacrtaj entitete Clan i Knjiga i vezu "pozajmljuje" sa atributom veze.',
        {entities: [
            {id: 'c', name: 'Clan', attributes: [at('broj_clanske', {key: true, type: 'INTEGER'}), at('ime'), at('prezime')]},
            {id: 'k', name: 'Knjiga', attributes: [at('isbn', {key: true}), at('naslov')]}],
        relationships: [{id: 'r1', name: 'pozajmljuje', ends: [{entity: 'c', card: 'N'}, {entity: 'k', card: 'N'}],
            attributes: [at('datum_pozajmice', {type: 'DATE'})]}]}),
    erPreset('er_weak_entity', 'bolnica', '44. ER: slab entitet (soba i krevet)',
        'Bolnica ima sobe sa jedinstvenim brojem. Kreveti se numerisu unutar sobe (krevet 1, 2, ... u svakoj sobi), pa se krevet '
        + 'ne moze identifikovati bez sobe. Nacrtaj slab entitet Krevet i identifikujucu vezu.',
        {entities: [
            {id: 's', name: 'Soba', attributes: [at('broj', {key: true, type: 'INTEGER'}), at('sprat', {type: 'INTEGER'})]},
            {id: 'k', name: 'Krevet', weak: true, identifiedBy: 'r1',
                attributes: [at('redni_broj', {key: true, type: 'INTEGER'})]}],
        relationships: [{id: 'r1', name: 'ima', identifying: true,
            ends: [{entity: 's', card: '1'}, {entity: 'k', card: 'N', total: true}], attributes: []}]}),
    erPreset('er_generalization', 'skola', '45. ER: generalizacija (osoba, nastavnik i ucenik)',
        'U skoli postoje osobe sa JMBG-om, imenom i prezimenom. Osoba je nastavnik (ima zvanje) ili ucenik (ima indeks), '
        + 'nikad oba, i svaka osoba je jedno od ta dva. Nacrtaj generalizaciju: disjunktnu i potpunu.',
        {entities: [
            {id: 'o', name: 'Osoba', attributes: [at('jmbg', {key: true}), at('ime'), at('prezime')]},
            {id: 'n', name: 'Nastavnik', attributes: [at('zvanje')]},
            {id: 'u', name: 'Ucenik', attributes: [at('indeks')]}],
        generalizations: [{id: 'g1', parent: 'o', children: ['n', 'u'], disjoint: true, total: true}]}),
);

// A guided project in four phases (ER, relational model, physical model, queries) over one business: the library.
PRESETS.push(
    {...erPreset('projekat_biblioteka_er', 'biblioteka', '46. Projekat Biblioteka, 1. faza: ER model',
        'Projekat u cetiri faze: ER model, relacioni model, fizicki model, upiti. Biblioteka ima autore (ime, drzava), knjige '
        + '(naslov, godina, zanr, dostupno), clanove (ime, jedinstven email, datum upisa) i pozajmice. Knjiga ima jednog autora, '
        + 'autor moze imati vise knjiga; clan pozajmljuje vise knjiga, a knjiga se pozajmljuje vise puta (datum pozajmice i '
        + 'vracanja pripadaju vezi). Nacrtaj ER model.',
        {entities: [
            {id: 'a', name: 'Autor', attributes: [at('id', {key: true, type: 'INTEGER'}), at('ime'), at('drzava')]},
            {id: 'k', name: 'Knjiga', attributes: [at('id', {key: true, type: 'INTEGER'}), at('naslov'),
                at('godina', {type: 'INTEGER'}), at('zanr'), at('dostupno', {type: 'INTEGER'})]},
            {id: 'c', name: 'Clan', attributes: [at('id', {key: true, type: 'INTEGER'}), at('ime'), at('email'),
                at('datum_upisa', {type: 'DATE'})]}],
        relationships: [
            {id: 'r1', name: 'napisao', ends: [{entity: 'k', card: 'N', total: true}, {entity: 'a', card: '1'}], attributes: []},
            {id: 'r2', name: 'pozajmljuje', ends: [{entity: 'c', card: 'N'}, {entity: 'k', card: 'N'}],
                attributes: [at('datum_pozajmice', {type: 'DATE'}), at('datum_vracanja', {type: 'DATE'})]}]}), group: 'bp3'},
    {
        id: 'projekat_biblioteka_relacioni',
        dataset: 'biblioteka',
        title: '47. Projekat Biblioteka, 2. faza: relacioni model',
        manual: true,
        group: 'bp3',
        sql: `-- Prevedi ER model u relacioni model do 3NF: napisi seme relacija, primarne i strane kljuceve.
-- Pomoc: veza 1:N daje strani kljuc na strani N; veza M:N daje posebnu tabelu sa atributima veze.
-- autori(id, ime, drzava)
-- knjige(id, naslov, godina, zanr, dostupno, autor_id -> autori)
-- clanovi(id, ime, email, datum_upisa)
-- pozajmice(...)  -- dopuni: kljuc i strani kljucevi
-- Proveri model u ER editoru (dugme "Prevedi u tabele") i uporedi sa tabelama baze ispod.
SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;`,
    },
    {
        id: 'projekat_biblioteka_fizicki',
        dataset: 'biblioteka',
        title: '48. Projekat Biblioteka, 3. faza: fizicki model',
        manual: true,
        group: 'bp3',
        sql: `-- Fizicki model: dopuni semu ogranicenjima i indeksima na kopiji tabele.
CREATE TABLE knjige2 (
    id INTEGER PRIMARY KEY,
    naslov TEXT NOT NULL,
    autor_id INTEGER NOT NULL REFERENCES autori(id),
    godina INTEGER NOT NULL CHECK (godina > 0),
    zanr TEXT NOT NULL,
    dostupno INTEGER NOT NULL DEFAULT 1 CHECK (dostupno >= 0)
);
-- Dodaj indeks po kojem se knjige najcesce traze (naslov) i pogled sa dostupnim knjigama.
-- CREATE INDEX ...
-- CREATE VIEW ...
SELECT name, type FROM sqlite_master WHERE name LIKE 'knjige2%';`,
    },
    {
        id: 'projekat_biblioteka_upiti',
        dataset: 'biblioteka',
        title: '49. Projekat Biblioteka, 4. faza: upiti',
        group: 'bp3',
        sql: `-- Odgovori upitima na pitanja biblioteke (dopuni i proveri svaki):
-- a) knjige koje clan 1 trenutno ima kod sebe (nije vratio)
SELECT k.naslov FROM pozajmice p JOIN knjige k ON k.id = p.knjiga_id WHERE p.clan_id = 1 AND p.datum_vracanja IS NULL;
-- b) autori sa vise od jedne knjige
SELECT a.ime, COUNT(*) AS knjiga FROM autori a JOIN knjige k ON k.autor_id = a.id GROUP BY a.id, a.ime HAVING COUNT(*) > 1;
-- c) clanovi koji nikad nisu pozajmili knjigu
SELECT ime FROM clanovi WHERE id NOT IN (SELECT clan_id FROM pozajmice);`,
    },
);

// The topics of the curriculum (Baze podataka II and III, plan of 2024) that a preset belongs to; 'bp3' is the default.
const BP2 = new Set(['skola_select_where', 'skola_like_between', 'filmovi_top_rated', 'skola_ddl_create', 'prodavnica_distinct',
    'skola_case_when', 'prodavnica_alter_table', 'skola_normalization_3nf', 'ra_basics', 'ra_join', 'fd_closure',
    'normalize_to_3nf', 'bolnica_dates']);
PRESETS.forEach((preset) => {
    preset.group = preset.group || (preset.language === 'er' || BP2.has(preset.id) ? 'bp2' : 'bp3');
});

/** Groups of presets, in the order they are listed. */
export const PRESET_GROUPS = ['bp2', 'bp3'];

/**
 * Find a preset by its identifier.
 *
 * @param {string} id Preset id
 * @returns {Object|null}
 */
export const getPreset = (id) => PRESETS.find((p) => p.id === id) || null;
