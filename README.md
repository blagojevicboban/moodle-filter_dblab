# DBLab Viewer Filter (`filter_dblab`)

**Website:** [DBLab on CodeLab Edu](https://codelabedu.com/sqlite-database-lab-moodle) · [playground](https://codelabedu.com/play-dblab) · [free question packs](https://codelabedu.com/packs)

[![Moodle Plugin CI](https://github.com/blagojevicboban/moodle-filter_dblab/actions/workflows/ci.yml/badge.svg)](https://github.com/blagojevicboban/moodle-filter_dblab/actions/workflows/ci.yml)
![Moodle 4.5 - 5.3](https://img.shields.io/badge/Moodle-4.5%20--%205.3-orange)
![PHP 8.2+](https://img.shields.io/badge/PHP-8.2%2B-777bb4)
![License GPL v3](https://img.shields.io/badge/License-GPL%20v3-blue)

Zero-install, 100% client-side SQLite WebAssembly (`sql.js`) database sandbox and interactive ER diagram filter for Moodle.

> **Dialect note:** DBLab runs **SQLite** in the browser with zero backend setup. For MySQL/MariaDB exercises with a server runner, use [CodeLab](https://github.com/blagojevicboban/moodle-filter_codelab).

## Live Demo

- **English:** https://demo.codelabedu.com/course/view.php?id=12
- **Srpski:** https://demo.codelabedu.com/course/view.php?id=13

## Screenshots

| Interactive SQLite Workspace | Step-by-Step Query Stepper |
|---|---|
| ![DBLab SQLite workspace](docs/screenshots/01-workspace.png) | ![DBLab Query Stepper](docs/screenshots/02-stepper.png) |

| Live ER Diagram | Conceptual ER Editor (Chen) |
|---|---|
| ![DBLab Live ER Diagram](docs/screenshots/03-er-diagram.png) | ![DBLab Conceptual ER Editor](docs/screenshots/04-conceptual-er.png) |

| Relational Algebra | Normalization |
|---|---|
| ![DBLab Relational Algebra](docs/screenshots/05-relational-algebra.png) | ![DBLab Normalization](docs/screenshots/06-normalization.png) |

| ORM View (EF Core & LINQ) | Database Unit Tests |
|---|---|
| ![DBLab ORM View](docs/screenshots/07-orm-view.png) | ![DBLab Database Unit Tests](docs/screenshots/08-db-tests.png) |

| NoSQL: Documents (MongoDB syntax) | NoSQL: Key-value (Redis commands) |
|---|---|
| ![DBLab documents](docs/screenshots/09-nosql-documents.png) | ![DBLab key-value](docs/screenshots/10-nosql-keyvalue.png) |

| NoSQL: Graph (Cypher) with the picture of the result |
|---|
| ![DBLab graph](docs/screenshots/11-nosql-graph.png) |

## Sample data in English or Serbian

Every built-in database and example comes in two versions: English (`school`, `library`, `store`, ...) and Serbian
(`skola`, `biblioteka`, `prodavnica`, ...). *Site administration > Plugins > Filters > DBLab* chooses which one is offered
first and used by a block which names no dataset: English on a new site, Serbian on a site upgraded from an older version.
The English files are generated from the Serbian ones by `devtools/gen-dblab-en.mjs`.

## Indexes, transactions, ORM, unit tests and backups

- **Query plan** shows `EXPLAIN QUERY PLAN` of every query in the editor as a tree, marking full scans, index searches
  and temporary B-trees. The script runs inside a savepoint which is rolled back, so one script can compare a query
  before and after `CREATE INDEX`.
- **ORM view** (button next to the query plan) shows the live schema as C# classes in EF Core style (keys, foreign keys, reference and collection navigations) and a small query builder that writes the LINQ expression and the SQL side by side. Without `Include` it also lists the extra query that runs once per row (the N+1 problem). Nothing is parsed or executed as LINQ.
- **Database tests** (the Run tests button) read tests from the editor: `-- test: name`, the SQL action, then `-- expect error` and/or `-- check: query` with `-- rows: [[...]]`. Each test runs on a fresh copy of the saved data and shows passed or failed with the reason.
- **Second session** opens another connection to the same database. Uncommitted changes are not visible to it, and it
  gets `database is locked` when it tries to write while the first one holds a lock.
- **Backup** exports the database as an SQL dump or a `.sqlite` file and restores either (up to 10 MB). Files stay in
  the browser.

The embed configuration can switch these off with `ui.allowPlan`, `ui.allowSessions` and `ui.allowBackup`.

## Relational algebra and normalization

The editor has a language switch beside the presets.

- **Relational algebra** evaluates expressions over the current database: `σ[condition](R)`, `π[a, b](R)`, `ρ[S](R)` or
  `ρ[a -> b](R)`, `⋈`, `⋈[condition]`, `×`, `∪`, `∩`, `−` and `÷`. Words (`select`, `project`, `rename`, `join`, `times`,
  `union`, `intersect`, `minus`, `divide`) work instead of the signs, which also have buttons. Results are sets. Each
  expression shows its rows, its tree with the row count of every node and the SQL it becomes. A simple query (columns,
  joins, `WHERE`, set operators) can be written back as algebra.
- **Normalization** reads a relation and its functional dependencies, one per line:

  ```
  R(A, B, C, D)
  A -> B
  B -> C
  closure: A
  decomposition: R1(A, B); R2(B, C); R3(A, D)
  ```

  It shows the closures asked for, the candidate keys, a minimal cover, the highest normal form with the dependencies
  which break the next one, and a 3NF decomposition. An own decomposition is checked for lossless join, dependency
  preservation and the normal form of every part. Relations have at most 15 attributes.

The embed configuration takes `language` (`sql`, `ra` or `fd`), `ui.allowAlgebra`, `ui.allowNormalization` and
`ui.allowLanguages` (`false` keeps the editor in its language).

## Conceptual ER editor (Chen)

An exercise with `"engine": "er"` opens a conceptual ER editor in Chen notation (`er-v1` JSON): strong and weak
entities, key/composite/multivalued/derived attributes, 1:1/1:N/M:N/n-ary relationships with cardinality and
participation, and generalizations (disjoint/overlapping, total/partial). The **Translate to tables** action generates
SQLite `CREATE TABLE` DDL using any of the three ISA translation strategies. Models can be exported as SVG, PNG or JSON,
and presets 40-46 provide ready-made conceptual ER tasks.

## MariaDB on the CodeLab runner

An exercise with `"engine": "mysql"` in its configuration runs on the CodeLab runner instead of in the browser, so the
stored routines, cursors, handlers, `CALL`, practice accounts and `{grant}`/`{revoke}` steps of MariaDB work. It needs
the plugin `tiny_codelab` (its web service `tiny_codelab_run`), a runner with SQL set up, and the capability
`tiny/codelab:run`. Without them the exercise shows a message. `setupSql` (MariaDB dialect) prepares the database before
each run; the student's code follows it. A result with one table is shown as a grid, anything else as the text of the
client.

## Class view and Follow the teacher

Students keep their own copy of an exercise on the server (the teacher sees it, the student can continue on another device)
and **Restore original** brings back the starting state. The teacher's **Class view** lists the copies of the class, shows
one large and can hide the names. **Broadcast live** lets the students follow the teacher: it is never automatic, the
workspace is locked while following, **Take a copy** keeps the teacher's work. It works for the SQLite and MariaDB
workspaces and the ER editor. Capabilities: `filter/dblab:sharework`, `filter/dblab:viewclasswork`, `filter/dblab:broadcast`.

## Requirements

- Moodle 4.5 to 5.3, PHP 8.2+
- No external runner or CDN required (`sql.js` 1.17.0 / SQLite 3.54.1 is bundled in `thirdparty/sqljs/`)

## Support the project

This plugin is free and open source, and every feature in it stays free. If it is useful in your teaching, you can support its development:

- [Sponsor on GitHub](https://github.com/sponsors/blagojevicboban)
- [Donate via PayPal](https://paypal.me/blagojevicboban)

A donation is voluntary. It does not unlock features or buy support. Bug reports and ideas are just as welcome in the issue tracker of this repository.
