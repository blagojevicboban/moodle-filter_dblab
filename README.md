# DBLab SQLite Sandbox Filter (`filter_dblab`)

[![Moodle Plugin CI](https://github.com/blagojevicboban/moodle-filter_dblab/actions/workflows/ci.yml/badge.svg)](https://github.com/blagojevicboban/moodle-filter_dblab/actions/workflows/ci.yml)
![Moodle 4.5 - 5.3](https://img.shields.io/badge/Moodle-4.5%20--%205.3-orange)
![PHP 8.2+](https://img.shields.io/badge/PHP-8.2%2B-777bb4)
![License GPL v3](https://img.shields.io/badge/License-GPL%20v3-blue)

Zero-install, 100% client-side SQLite WebAssembly (`sql.js`) database sandbox and interactive ER diagram filter for Moodle.

> **Dialect note:** DBLab runs **SQLite** in the browser with zero backend setup. For MySQL/MariaDB exercises with a server runner, use [CodeLab](https://github.com/blagojevicboban/moodle-filter_codelab).

## Requirements

- Moodle 4.5 to 5.3, PHP 8.2+
- No external runner or CDN required (`sql.js` 1.17.0 / SQLite 3.54.1 is bundled in `thirdparty/sqljs/`)
