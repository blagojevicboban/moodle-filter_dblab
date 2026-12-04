# DBLab TODO: predlozi i izmene

Ovde idu svi predlozi i planirane izmene za DBLab (`filter_dblab`, `tiny_dblab`, `qtype_dblab`). Urađena stavka se
briše odavde i upisuje u CHANGELOG. Kod, README i CHANGELOG na engleskom; novi stringovi (i tekstovi zadataka, nazivi
skupova podataka) idu u `en`, `sr_lt` i `sr_cr`.

Izvor (2026-12-04): nastavni plan i program za profil elektrotehničar informacionih tehnologija (`tit_sp_12_2024.pdf`):
**Baze podataka, II i III razred** (II: 35 T + 70 V; III: 68 V; trinaest tema), deo **Razvoja softverskih projekata IV**
(jedinično testiranje baze) i **Veb programiranja IV** (ORM, transakcije).

Stanje: `filter_dblab` 1.0.0 (SQLite 3.54 u pregledaču preko `sql.js`, ER dijagram iz šeme, Query Stepper, 6 skupova
podataka, 25 preseta), `tiny_dblab` 1.0.0, `qtype_dblab` 1.0.0 (režimi `select_result`, `ddl_schema`, `dml_state`,
`sql_constraints`; serverska provera preko `PDO_SQLITE`), sva tri čista.

Stavke označene **[dizajn]** traže odobrenje maintainera pre koda.

---

## 1. Pokrivenost po temama

### II razred

| Tema (T + V) | Pokrivenost | Šta ima | Šta fali |
|---|---|---|---|
| Osnovni pojmovi (3 + 6) | ~50 % | SUBP u pregledaču, stablo šeme | – (teorija) |
| Konceptualni model (6 + 12) | ~25 % | ER dijagram **izveden iz tabela** (vrane noge, `+ Table`, `+ Relation N:M`) | **konceptualni ER editor** (Čenova notacija: entitet, atribut, ključ, veza sa kardinalnošću i participacijom, slabi entitet, **generalizacija/specijalizacija**, **agregacija**) i ocenjivanje ER dijagrama |
| Relacioni model (7 + 16) | ~35 % | ograničenja, `skola_normalization_3nf` | **relaciona algebra** (σ, π, ⋈, ∪, −, ×, ρ) sa izvršavanjem, **prevođenje ER → relacioni** (provera), **funkcionalne zavisnosti i normalizacija** (zatvorenje, ključevi kandidati, prepoznavanje 1NF/2NF/3NF, dekompozicija) |
| Osnove SQL-a (3) | ✅ | DDL/DML/upiti | DCL i TCL kao pojmovi (SQLite nema `GRANT`) |
| Definisanje strukture (6 + 14) | ✅ | `CREATE`, `ALTER`, ograničenja, `ddl_schema` | prikaz definicije tabele kao vežba |
| Upiti nad jednom tabelom (10 + 22) | ✅ | `SELECT`, `WHERE`, `ORDER BY`, `DISTINCT`, `LIMIT`, funkcije | funkcije konverzije (dijalekt: SQLite ima `CAST`, nema `TO_CHAR`; dokumentovati) |

### III razred (samo vežbe)

| Tema (V) | Pokrivenost | Šta fali |
|---|---|---|
| Sažimanje i grupisanje (8) | ✅ | – |
| Spojevi (16) | ✅ | preset za `RIGHT` i `FULL OUTER JOIN` (SQLite ≥ 3.39 ih ima) |
| Podupiti i skupovne operacije (10) | ✅ | `MINUS` iz plana je u SQLite-u `EXCEPT`; `INTERSECT` preset |
| Promena sadržaja (6) | ✅ | `INSERT … SELECT` preset |
| Indeksi, pogledi, okidači (8) | ~50 % | **`EXPLAIN QUERY PLAN` vizuelno** (sa i bez indeksa, redosled kolona u složenom indeksu), **okidači** (preset i provera), ažuriranje kroz pogled (`INSTEAD OF` okidač) |
| Funkcije, procedure, kursori (14) | **0 %** | SQLite nema uskladištene procedure, funkcije u SQL-u ni kursore; plan traži T-SQL ili PL/SQL |
| Upravljačke naredbe (6) | ~20 % | **transakcije** (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`) kao vežba, **korisnici i prava** (`CREATE USER`, `GRANT`, `REVOKE`), **rezervna kopija i oporavak** |

---

## 2. Faze

Procena: **S** do 2 dana, **M** 3–5 dana, **L** više od nedelju dana.

### D1: Indeksi, okidači, transakcije, rezervne kopije u SQLite-u (`1.1.0`, M)

- **Plan izvršavanja**: dugme „Plan“ prikazuje `EXPLAIN QUERY PLAN` kao stablo (SCAN tabela, SEARCH sa indeksom,
  privremeno B-stablo za `ORDER BY`), pored broja pročitanih redova (`sqlite3_stmt_status` nije dostupan u `sql.js`;
  meriti preko `COUNT` ili prikazati samo plan). Preset `indexes_plan` (isti upit pre i posle `CREATE INDEX`, složen
  indeks `(a, b)` koji pomaže `WHERE a = ?` ali ne `WHERE b = ?`).
- **Okidači**: preseti `trigger_audit` (dnevnik izmena), `trigger_integrity` (zabrana negativne zalihe sa `RAISE`),
  `view_instead_of` (ažuriranje kroz pogled). qtype: `ddl_schema` proverava i okidače i poglede (proveriti da li već
  proverava; ako ne, dodati), `dml_state` posle akcije koja okida okidač.
- **Transakcije**: dve sesije (dve kartice uređivača nad istom bazom, kao dva korisnika) da se vidi izolacija i
  zaključavanje; `ROLLBACK` vraća stanje; `SAVEPOINT`. Preset `transactions_bank` (prenos novca, greška u sredini).
- **Rezervna kopija i oporavak**: „Izvezi bazu“ (SQL dump i `.sqlite` fajl), „Uvezi bazu“; vežba „obrisan sadržaj,
  vrati iz kopije“.
- **Preseti dijalekta**: `except_minus` (sa napomenom da je `MINUS` Oracle naziv), `intersect`, `right_full_join`,
  `insert_select`.

### D2: Server mod: MySQL/MariaDB preko codelab-runner-a (`1.2.0`, L) **[dizajn]**

Teme III razreda „Funkcije, procedure, kursori“ (14 časova) i „Upravljačke naredbe“ (korisnici, prava) ne mogu u
SQLite-u. README već upućuje na CodeLab za MySQL; predlog je da DBLab dobije isti izvršni put.

- **`engine: "mysql"`** u konfiguraciji vežbe: upit ide na codelab-runner (već ima MySQL sandbox po učeniku,
  `CODELAB_MYSQL_PASSWORD`), rezultat se prikazuje u istoj mreži rezultata, ER dijagram iz `information_schema`.
- Podržano: `CREATE FUNCTION`, `CREATE PROCEDURE`, `DECLARE … CURSOR`, `IF`, `WHILE`, `LOOP`, `HANDLER`, `CALL`,
  `CREATE USER`, `GRANT`, `REVOKE`, `SHOW GRANTS`, prijava kao drugi korisnik (da se vidi zabrana), `mysqldump`-stil
  izvoz.
- **qtype**: novi režimi `routine_result` (poziv funkcije ili procedure sa skrivenim argumentima, kao skriveni testovi),
  `grants_state` (prava korisnika posle skripte učenika); provera se izvršava na runner-u, ne u `PDO_SQLITE`.
- **Pitanja za maintainera**: (a) DBLab koristi runner direktno ili preko `tiny_codelab` backend sloja; (b) MySQL ili
  i SQL Server (plan Veb programiranja IV koristi SQL Server, a BP ostavlja izbor nastavniku: „T-SQL, PL/SQL …“);
  (c) šta kad runner nije podešen (vežba se prikazuje sa porukom, kao u CodeLab-u).

### D3: Konceptualni ER model (`1.3.0`, L) **[dizajn]**

- **Editor ER dijagrama u Čenovoj notaciji**: entitet (jak, slab), atribut (ključni, višeznačni, izvedeni, složen),
  veza (stepen, kardinalnost 1:1, 1:N, M:N, participacija obavezna/opciona), generalizacija/specijalizacija (ISA,
  disjunktna/preklapajuća, potpuna/delimična), agregacija. Čuva se kao JSON (`er-v1`), izvoz PNG/SVG.
- **Prevođenje u relacioni model**: dugme „Prevedi“ predlaže tabele po pravilima (M:N → vezna tabela, slab entitet →
  složen ključ, ISA → tri varijante); učenik može da uporedi svoj `CREATE TABLE` sa predlogom.
- **qtype**: režim `er_model` poredi dijagram učenika sa rešenjem nastavnika (entiteti po imenu uz sinonime, atributi,
  ključevi, veze sa kardinalnošću; delimični bodovi po stavci; nazivi se porede bez velikih slova i dijakritika).
- **Preseti**: vežbe iz plana: entitet/atribut/instanca/identifikator, veze 1:1 i 1:N, veze M:N, ER sa generalizacijom
  i agregacijom; pisani pod opisom poslovanja (škola, biblioteka, bolnica: postojeći skupovi podataka).
- **Pitanje za maintainera**: da li proširiti postojeći `erdiagram.js` (deli se sa `tiny_codelab`, `VENDOR.json`) ili
  napraviti poseban konceptualni editor; i notacija (Čen ili vrane noge za oba nivoa).

### D4: Relaciona algebra i normalizacija (`1.4.0`, M)

- **Relaciona algebra**: unos izraza (σ, π, ⋈, ⋈θ, ∪, ∩, −, ×, ρ, ÷; i ASCII oblik `select[cond](R)`), prevod u SQL i
  izvršavanje nad istim skupom podataka, stablo izraza; obrnuto: za jednostavan SQL prikaži izraz. qtype režim
  `ra_result` (rezultat kao `select_result`).
- **Normalizacija**: unos relacije i funkcionalnih zavisnosti; alat računa zatvorenje atributa, ključeve kandidate,
  minimalno pokrivanje, prepoznaje 1NF/2NF/3NF (i BCNF informativno) sa objašnjenjem koja zavisnost krši formu
  (delimična, tranzitivna), predlaže dekompoziciju i proverava spoj bez gubitaka. qtype: učenik upisuje ključeve
  kandidate, normalnu formu i dekompoziciju; server proverava.
- **Preseti**: `ra_basics`, `ra_join`, `fd_closure`, `normalize_to_3nf` (proširenje postojećeg
  `skola_normalization_3nf`).

### D5: ORM i jedinično testiranje baze (`1.5.0`, M) **[dizajn]**

- **ORM pogled** (Veb programiranje IV, RSP IV): za tabelu prikaz klase modela (C# ili JS) i mapiranje kolona,
  navigacionih svojstava i stranih ključeva; LINQ ili ORM izraz pored SQL-a koji generiše (`Where`, `OrderBy`,
  `Include`), za razumevanje N+1 problema. Samo prikaz i poređenje, bez pravog EF Core-a.
- **Jedinični testovi baze**: vežba u kojoj učenik piše testove kao SQL upite sa očekivanim rezultatom (npr.
  „posle `INSERT` sa negativnom količinom tabela je nepromenjena“); DBLab ih pokreće i prikazuje prošao/pao. Veza sa
  qtype skrivenim testovima.

### D6: Preseti po planu i banka pitanja (S)

- Grupe preseta **„Baze podataka II“** i **„Baze podataka III (plan 2024)“** redom tema i vežbi iz plana, svaka sa
  ishodom u opisu; četiri faze projektnog zadatka iz plana (ER → relacioni → fizički model → upiti) kao jedan vođeni
  projekat nad novim skupom podataka koji učenik bira.
- Banka pitanja (XML, `examples/bp-2/`, `examples/bp-3/`, export-ignore) prema proverama koje plan navodi na kraju tema
  (ER za poslovni zahtev, ER → relacioni do 3NF, relaciona algebra, kreiranje baze sa ograničenjima, upiti po temama,
  indeksi/pogledi/okidači, funkcije i procedure).

---

## 3. Redosled

| Verzija | Faze | Zašto |
|---|---|---|
| `1.1.0` | D1 | mali posao u postojećem motoru, pokriva temu indeksa, okidača i transakcija |
| `1.2.0` | D2 | 20 časova III razreda danas nema alat |
| `1.3.0` | D3 | konceptualni model je 18 časova II razreda |
| `1.4.0` | D4 | relacioni model i normalizacija |
| kasnije | D5, D6 | ORM, testovi, zaokruživanje |

## 4. Pre početka

1. Issue „DBLab i plan Baza podataka“ sa §1 i §3; dizajn-komentari za D2 (runner), D3 (ER editor i deljeni kod sa
   `tiny_codelab`) i D5.
2. Novi režimi provere: ista logika u pregledaču i u PHP-u (`verifier.php`), PHPUnit i Node testovi, Behat za preset,
   stringovi u `en`, `sr_lt`, `sr_cr`.
