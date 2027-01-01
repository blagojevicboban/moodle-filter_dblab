# Changelog

All notable changes to `filter_dblab` are documented in this file.

## 1.11.0 - 2027-01-01

- Optional Lab Tutor: with the plugin `local_labtutor` installed and switched on, a tutor character beside an exercise gives three levels of hints, never the solution. Without that plugin nothing changes.
- The colours follow the dark theme of Moodle (`data-bs-theme="dark"`).

## 1.10.2 - 2026-12-28

### Fixed
- A query without an end (a recursive `WITH` without a condition, a huge join) no longer freezes the page. Run, Step, Query plan, Database tests and relational algebra are tried first in a Web Worker; after 5 seconds the query is stopped, with a message, and the database stays as it was. A query which only returns endless rows shows the first ones.
- A `SELECT` without rows shows the names of its columns and "0 rows" instead of "Statement executed successfully."
- The number of rows has the right plural ("1 row", in Serbian "4 reda").
- The badges with the version of SQLite and the number of rows had white text on light grey.

## 1.10.1 - 2026-12-28

### Fixed
- *Run on MariaDB* always said that the run is not available, because the page did not wait for the answer of the runner.
- The class view always said that the copies could not be loaded. It now also lists the students who have not started, and with separate groups the limit of copies counts only the teacher's own students.

## 1.10.0 - 2026-12-27

### Added
- ER editor: two elements can be linked with the keyboard. L starts a link from the selected element, the arrow keys choose the other one and Enter connects them (two entities get a relationship 1:N, a relationship a new end, a generalization a new subtype); Esc cancels. The keys are described under the drawing.

### Changed
- A page downloads the sample databases and examples of one language only. The data of the other language is downloaded when somebody chooses one of its databases.
- The SQLite workspace is split into smaller modules (sessions, backup, schema tree, steps, options). `datasets-lazy`, `presets-lazy` and their non-relational counterparts keep their exports.

### Fixed
- Phones: the toolbar wraps, and the schema tree and the ER drawing are no longer wider than the screen.
- Results of the ER editor are announced to screen readers (`aria-live` was not set).
- Changing to normalization on a block with English data offered the Serbian example.

## 1.9.0 - 2026-12-27

### Added
- MongoDB engine: positional `$` update operator, `$lookup` with `pipeline` and `let`, and `$graphLookup`.
- Cypher graph engine: `shortestPath()`, `allShortestPaths()`, path variables (`p = ...`), `nodes(p)`, `relationships(p)` and `length(p)`.
- PHPUnit tests for `text_filter` deduplication, Privacy API (`filter_dblab_work`, `filter_dblab_live`), orphan observer and scheduled `cleanup_work` task.

### Changed
- Lazy loading for all workspaces, engines, datasets, presets and vendored ER/DDL modules (reduces `filter_dblab` global `first.js` footprint from 278.2 KB to 5.9 KB).
- Native dark (`vs-dark`) and high-contrast (`hc-black`) CSS themes with Bootstrap `data-bs-theme="dark"` instead of `filter: invert(...)`, also when the page opens with a stored theme.
- Deduplicated `js_call_amd('filter_dblab/viewer', 'init', ...)` per `$PAGE` in `text_filter`.
- Added ARIA `tree`/`treeitem` and `aria-live="polite"` attributes to query plan and ORM views.

## 1.8.0 - 2026-12-22

### Added
- English sample data: every built-in database (SQLite and non-relational) and every example now exists with English table names, column names, data and comments, beside the Serbian one.
- Setting **Language of the sample databases** (`filter_dblab/datalang`): English on a new site, kept Serbian on an upgraded one. Blocks and questions which name a dataset keep it.

## 1.7.1 - 2026-12-20

- Faster pages on the whole site: the internal modules are no longer part of the JavaScript that Moodle loads on every page (first.js). They are loaded only on pages that use the plugin.

## [1.7.0] - 2026-12-13

### Added
- Keyboard navigation in the Chen ER editor: with the diagram focused, the arrow keys select the previous or next element (entities, relationships, generalizations), Home and End the first or the last; Alt with the arrows moves the selected element by 10 units, Alt+Shift by 1 (not in read-only blocks). A screen reader hears the element selected or the new position and a hint in the description of the diagram. New strings `ce_kb_hint`, `ce_kb_hint_move`, `ce_kb_moved`, `ce_kb_selected` in en, sr_lt and sr_cr.

## [1.6.1] - 2026-12-13

### Changed
- Accessibility of the query plan and the ORM view: the statement and the code blocks can be reached with the keyboard (long lines scroll) and have names, the plan steps list and the ORM form and the navigation checkboxes are named groups, the two ORM sections are real headings. New strings `planstatement`, `plansteps`, `ormnavigations` in en, sr_lt and sr_cr.

## [1.6.0] - 2026-12-13

### Added
- Autocomplete in the NoSQL editors (same dropdown as SQL; Ctrl+Space forces it): collections after `db.`, collection methods after `db.name.`, cursor methods after a call, MongoDB operators after `# Changelog

All notable changes to `filter_dblab` are documented in this file.

, the fields of the collection named in the statement; Redis commands at the start of a line and the existing keys after them; Cypher keywords and, after `:`, node labels inside round brackets and relationship types inside square brackets.
- Ctrl+Enter runs the query even while the completion list is open.

## [1.5.1] - 2026-12-13

### Added
- Screen readers: the Chen ER editor has a text description of the diagram (every entity with its attributes, every relationship with its ends, every generalization) and a summary as the name of the picture; the graph of the NoSQL workspace has the nodes and relationships as text, marking those returned by the last query. Texts in en, sr_lt and sr_cr.

## [1.5.0] - 2026-12-12

### Added
- Non-relational models for the elective "Nerelacione baze podataka" (engine `nosql`, `model`: `document`, `kv`, `graph`), all in the browser, no server:
  - documents with MongoDB syntax: find with operators, projection, sort/skip/limit, insert/update/delete with update operators, unique indexes, aggregate ($match, $group, $project, $unwind, $lookup, $addFields, $facet, ...);
  - key-value with Redis commands: strings, hashes, lists, sets, sorted sets, expiry (ADVANCE moves the clock);
  - graph with a subset of Cypher: MATCH with variable length paths, WHERE, CREATE, MERGE, SET, DELETE, WITH, UNWIND, aggregation, plus a picture of the graph.
- 9 datasets and 31 presets, texts in en, sr_lt, sr_cr.

## [1.4.2] - 2026-12-10

### Fixed
- Loading sql.js no longer logs an uncaught requirejs error on every page with a DBLab block: the library is loaded as a named AMD module through requirejs (reviewer issue: Mismatched anonymous define).
- Hard-coded texts moved to the language files (en, sr_lt, sr_cr): the titles of the 49 presets, the tasks of the ER presets, the ON DELETE and ON UPDATE options and the column flags of the ER dialogs, and the names of the relational algebra operator buttons (reviewer issue: hard-coded language strings).

## [1.4.1] - 2026-12-09

### Changed
- Colour theme follows the colour mode of Moodle (Moodle 5.3 and later) until the student picks a theme with the button; older Moodle stays light. The own choice, saved under codelab_theme, always wins. Inside the workspace Bootstrap stays light, so the dark theme is not inverted twice.

## [1.4.0] - 2026-12-07

### Added
- Class view, Follow the teacher and Restore original, as in CodeLab and Algorithm: a student's own copy of an exercise is kept on the server, the teacher sees the copies of the class, broadcasts an exercise live and the students follow it (never automatically). Works for the SQLite workspace, the MariaDB workspace and the ER editor. New capabilities `filter/dblab:sharework`, `viewclasswork` and `broadcast`.

## [1.3.0] - 2026-12-06

### Added
- Engine `mysql`: the exercise runs on the CodeLab runner (MariaDB), with practice accounts and `{grant}`/`{revoke}` steps, through the CodeLab editor plugin.
- Conceptual ER model (`er-v1`) with the Chen editor, translation to tables (1:N, 1:1, M:N, weak entities, generalization) and export to SVG, PNG and JSON.
- Presets 40-49: ER tasks and a guided project in four phases; presets are grouped by Baze podataka II and III.
- ORM view: the schema as C# classes in EF Core style, and a query builder showing LINQ next to SQL, with the N+1 case.
- Database unit tests: `-- test:` blocks run on a fresh copy of the data, with passed or failed and the reason.

## [1.2.0] - 2026-12-06

### Added
- Relational algebra editor: selection, projection, renaming, joins, set operators and division, with an expression tree, row counts and the SQL translation. A simple query can be written as algebra.
- Normalization: attribute closures, candidate keys, minimal cover, highest normal form, 3NF decomposition and a check of an own decomposition.
- Query plan as a tree, a second session on the same database, and export and import of SQL dumps and `.sqlite` files.
- Views, indexes and triggers in the schema tree.
- Presets 26-39.

## [1.1.0] - 2026-12-05

### Added
- Full screen button for the workspace, as in the CodeLab and Algorithm plugins.

### Changed
- The filter is now called DBLab Viewer.

## [1.0.0] - 2026-12-02

### Added
- Stable 1.0.0 release with Behat scenario, live screenshots and verified Moodle 4.5–5.3 CI.

## [0.1.0] - 2026-12-02

### Added
- Zero-install client-side SQLite WebAssembly sandbox powered by bundled `sql.js` 1.17.0 (SQLite 3.54.1) with `ArrayBuffer` fallback.
- Split-screen workspace with live `PRAGMA` schema tree, click-to-insert identifiers, schema-aware SQL autocomplete and paginated CSV-exportable result grid.
- Lazy-loaded interactive SVG ER diagram synced from `tiny_codelab` (`amd/src/codelab/` with CI hash verification via `VENDOR.json`).
- SQLite DDL dialect wrapper (`sqlddl_sqlite.js`) and step-by-step `SELECT` Query Stepper (`FROM/JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT/ORDER BY`).
- Visual result diff renderer for expected vs. actual rows.
- 6 built-in relational datasets (`skola`, `biblioteka`, `prodavnica`, `kompanija`, `filmovi`, `bolnica`) and 25 curriculum-aligned SQL presets.
- English, Serbian Latin (ekavian) and Serbian Cyrillic translations.
