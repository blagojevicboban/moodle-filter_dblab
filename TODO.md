# DBLab TODO: predlozi i izmene

Ovde idu svi predlozi i planirane izmene za DBLab (`filter_dblab`, `tiny_dblab`, `qtype_dblab`). Urađena stavka se
briše odavde i upisuje u CHANGELOG. Kod, README i CHANGELOG na engleskom; novi stringovi (i tekstovi zadataka, nazivi
skupova podataka) idu u `en`, `sr_lt` i `sr_cr`.

Izvor (2026-12-04): nastavni plan i program za profil elektrotehničar informacionih tehnologija (`tit_sp_12_2024.pdf`):
**Baze podataka, II i III razred** (II: 35 T + 70 V; III: 68 V; trinaest tema), deo **Razvoja softverskih projekata IV**
(jedinično testiranje baze) i **Veb programiranja IV** (ORM, transakcije).

Stanje: `filter_dblab` 1.10.1 (engleske i srpske baze preko `filter_dblab/datalang`, pregled odeljenja, Prati nastavnika i Vrati original za SQLite, MariaDB, NoSQL i ER; SQLite 3.54 u pregledaču preko `sql.js`, MariaDB/MySQL preko CodeLab runner-a, NoSQL dokumenti/ključ–vrednost/graf u pregledaču, konceptualni ER editor u Čenovoj notaciji sa prevođenjem u tabele, Query Stepper, plan upita, druga sesija, rezervne kopije, relaciona algebra, normalizacija, ORM pogled, jedinični testovi baze, 6 relacionih baza sa 49 preseta + 9 NoSQL baza sa 30 preseta), `tiny_dblab` 1.5.0 (svi motori uključujući NoSQL i grupisani preseti po `datalang`), `qtype_dblab` 1.6.0 (12 režima: `select_result`, `ddl_schema`, `dml_state`, `sql_constraints`, `ra_result`, `normalization`, `routine_result`, `grants_state`, `er_model`, `db_tests`, `nosql_result`, `nosql_state`, plus 6 XML banaka pitanja u `examples/bp-2/` i `examples/bp-3/`), `assignsubmission_dblab` 0.2.0 (predaja DBLab rada u Moodle zadatku). Detaljan plan daljih unapređenja: `docs/moodle-dblab/PLAN-01-analiza-i-unapredjenja.md`.

---

## 1. Pokrivenost po temama

### II razred

| Tema (T + V) | Pokrivenost | Šta ima |
|---|---|---|
| Osnovni pojmovi (3 + 6) | ✅ | SUBP u pregledaču, stablo šeme |
| Konceptualni model (6 + 12) | ✅ | konceptualni ER editor (`engine: "er"`, Čenova notacija: entitet, slab entitet, atributi, veze 1:1/1:N/M:N, generalizacija), izvoz SVG/PNG/JSON, preseti 40–45, `er_model` ocenjivanje |
| Relacioni model (7 + 16) | ✅ | ograničenja, prevođenje ER → relacioni (3 varijante generalizacije), relaciona algebra, funkcionalne zavisnosti i normalizacija (alat i qtype) |
| Osnove SQL-a (3) | ✅ | DDL/DML/DQL, TCL (transakcije/sesije), DCL (`GRANT`/`REVOKE` u `mysql` režimu) |
| Definisanje strukture (6 + 14) | ✅ | `CREATE`, `ALTER`, ograničenja, `ddl_schema` |
| Upiti nad jednom tabelom (10 + 22) | ✅ | `SELECT`, `WHERE`, `ORDER BY`, `DISTINCT`, `LIMIT`, funkcije (`CAST` u SQLite-u) |

### III razred (samo vežbe)

| Tema (V) | Pokrivenost | Šta ima |
|---|---|---|
| Sažimanje i grupisanje (8) | ✅ | `GROUP BY`, `HAVING`, agregatne funkcije, Query Stepper |
| Spojevi (16) | ✅ | `INNER`, `LEFT`, samo-spoj, višestruki spojevi |
| Podupiti i skupovne operacije (10) | ✅ | podupiti, `UNION`, `INTERSECT`, `EXCEPT` |
| Promena sadržaja (6) | ✅ | `INSERT`, `UPDATE`, `DELETE`, `dml_state` |
| Indeksi, pogledi, okidači (8) | ✅ | stablo šeme, `EXPLAIN QUERY PLAN`, provera indeksa/pogleda/okidača |
| Funkcije, procedure, kursori (14) | ✅ | `engine: "mysql"` preko CodeLab runner-a (MariaDB), `routine_result` ocenjivanje, banka pitanja |
| Upravljačke naredbe (6) | ✅ | druga sesija i zaključavanje u SQLite-u; praksa naloga, `GRANT`/`REVOKE`, `grants_state` ocenjivanje |

### IV razred (veza sa BP)

| Oblast | Pokrivenost | Šta ima |
|---|---|---|
| Veb programiranje IV: ORM i transakcije | ✅ | ORM pogled (C# EF Core klase + LINQ/SQL graditelj sa N+1), druga sesija |
| Razvoj softverskih projekata IV: jedinično testiranje baze | ✅ | `-- test:` blokovi u radnom prostoru, `db_tests` režim ocenjivanja |
| Projektni zadatak (4 faze) | ✅ | preseti 46–49 (ER → relacioni → fizički model → upiti nad bibliotekom) |

---

## 2. Opciona buduća proširenja (van plana 1.3.0 / 1.2.0)

Sve planirane faze (D1–D6) su završene. Sledeće stavke su opcionalne za kasnija izdanja:

- **Konceptualni ER — agregacija**: podrška za agregaciju (veza tretirana kao entitet) u `er-v1` modelu, Čenovom editoru i `er_model` ocenjivanju.
- **Server mod (`engine: "mysql"`) — proširenja**: ER dijagram iz `information_schema` i `mysqldump`-stil izvoz za MariaDB vežbe.
- **SQL Server (T-SQL)**: eventualna podrška za T-SQL dijalekt ako runner dobije SQL Server kontejner.

## NoSQL (nerelacione baze, izborni IV razred)

Urađeno: 1.5.0 dokumenti, ključ–vrednost, graf (filter + tiny); qtype 1.3.x ocenjivanje preko CodeLab runnera (`nosql_result`, `nosql_state`); demo kurs 12 i opis za Marketplace; 1.5.1 tekstualni opis ER dijagrama i grafa za čitače ekrana. Preostalo:
- `$` pozicioni operator u update-u; `$lookup` sa pipeline-om; `$graphLookup`; Cypher `shortestPath`.
