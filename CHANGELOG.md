# Changelog

All notable changes to `filter_dblab` are documented in this file.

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
