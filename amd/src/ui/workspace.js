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
 * Interactive split-screen DBLab workspace: live schema tree, lazy ER diagram, SQL editor and result grid.
 *
 * @module     filter_dblab/ui/workspace
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import {createDatabase} from '../engine/sqlite_runner';
import {introspectDatabase} from '../engine/sqlddl_sqlite';
import {buildQuerySteps} from '../engine/query_stepper';
import {getDataset, listDatasets} from '../datasets';
import {PRESETS, getPreset} from '../presets';
import {renderError, renderResultGrid} from './result_grid';
import {attachAutocomplete} from './autocomplete';
import {fullscreenButton} from '../fullscreen';

let seq = 0;
let cachedStrings = null;

/**
 * Load localised UI strings for the DBLab workspace once.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    if (!cachedStrings) {
        const keys = [
            'dataset_biblioteka', 'dataset_bolnica', 'dataset_filmovi', 'dataset_kompanija',
            'dataset_prodavnica', 'dataset_skola', 'diffstatus', 'erdiagram', 'executedin', 'exitfullscreen', 'exportcsv',
            'fullscreen', 'notables', 'presetselect', 'queryok', 'resetdb', 'rows', 'runsql',
            'schematables', 'sqleditor', 'stepempty', 'stepsql', 'toolbar', 'truncated', 'views',
        ];
        const vals = await getStrings(keys.map((key) => ({key, component: 'filter_dblab'})));
        cachedStrings = {};
        keys.forEach((k, i) => {
            cachedStrings[k] = vals[i];
        });
    }
    return cachedStrings;
};

/**
 * Insert text at the current cursor position in a textarea.
 *
 * @param {HTMLTextAreaElement} textarea Target editor
 * @param {string} snippet Text to insert
 */
const insertAtCursor = (textarea, snippet) => {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    const next = start + snippet.length;
    textarea.setSelectionRange(next, next);
    textarea.focus();
};

/**
 * Render the live schema tree (tables, row counts, PK/FK badges, columns) into the sidebar.
 *
 * @param {HTMLElement} host Sidebar container
 * @param {{tables: Array<Object>, views: Array<string>}} schema Introspected schema
 * @param {HTMLTextAreaElement} textarea Editor to insert clicked identifiers into
 * @param {Object<string, string>} strings Localised strings
 */
const renderSchemaTree = (host, schema, textarea, strings) => {
    host.textContent = '';
    if (!schema.tables.length) {
        const empty = document.createElement('p');
        empty.className = 'text-muted small mb-0 p-2';
        empty.textContent = strings.notables;
        host.appendChild(empty);
        return;
    }

    for (const table of schema.tables) {
        const card = document.createElement('div');
        card.className = 'dblab-schema-table mb-2';

        const header = document.createElement('button');
        header.type = 'button';
        header.className = 'dblab-schema-tname btn btn-link btn-sm p-0 text-start fw-semibold';
        header.textContent = `${table.name} (${table.rowCount})`;
        header.addEventListener('click', () => insertAtCursor(textarea, table.name));
        card.appendChild(header);

        const list = document.createElement('ul');
        list.className = 'list-unstyled mb-0 ps-2 small';
        for (const col of table.columns) {
            const li = document.createElement('li');
            li.className = 'dblab-schema-col d-flex align-items-center justify-content-between gap-1';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-link btn-sm p-0 text-body text-decoration-none font-monospace';
            btn.textContent = col.name;
            btn.addEventListener('click', () => insertAtCursor(textarea, col.name));
            li.appendChild(btn);

            const badges = document.createElement('span');
            badges.className = 'dblab-schema-meta text-muted';
            const tags = [];
            if (col.pk) {
                tags.push('PK');
            }
            if (col.fk) {
                tags.push(`FK->${col.fk.table}`);
            }
            tags.push(col.type);
            badges.textContent = tags.join(' ');
            li.appendChild(badges);
            list.appendChild(li);
        }
        card.appendChild(list);
        host.appendChild(card);
    }

    if (schema.views.length) {
        const vh = document.createElement('div');
        vh.className = 'small fw-semibold text-muted mt-2';
        vh.textContent = `${strings.views}: ${schema.views.join(', ')}`;
        host.appendChild(vh);
    }
};

/**
 * Render interactive step-by-step SQL query execution tabs into the output container.
 *
 * @param {HTMLElement} output Result container
 * @param {Array<Object>} steps Steps returned by buildQuerySteps
 * @param {Object<string, string>} strings Localised UI strings
 */
const renderStepperView = (output, steps, strings) => {
    output.textContent = '';
    if (!steps.length) {
        const info = document.createElement('div');
        info.className = 'alert alert-info py-1 px-2 mb-0 small';
        info.textContent = strings.stepempty;
        output.appendChild(info);
        return;
    }
    const nav = document.createElement('div');
    nav.className = 'btn-group btn-group-sm flex-wrap mb-2';
    const body = document.createElement('div');
    const showStep = (idx) => {
        nav.querySelectorAll('button').forEach((b, i) => {
            b.classList.toggle('btn-primary', i === idx);
            b.classList.toggle('btn-outline-secondary', i !== idx);
        });
        const st = steps[idx];
        body.textContent = '';
        const pre = document.createElement('pre');
        pre.className = 'small bg-light border rounded p-2 mb-2 font-monospace';
        pre.textContent = st.sql;
        body.appendChild(pre);
        const gridHost = document.createElement('div');
        body.appendChild(gridHost);
        renderResultGrid(gridHost, [st.result], 0, strings);
    };
    steps.forEach((st, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-outline-secondary';
        btn.textContent = `${st.label} (${st.rowCount})`;
        btn.addEventListener('click', () => showStep(idx));
        nav.appendChild(btn);
    });
    output.append(nav, body);
    showStep(0);
};

/**
 * Lazy-load the synced CodeLab ErDiagram module using RequireJS AMD (no dynamic import()).
 *
 * @returns {Promise<Function>} ErDiagram constructor
 */
const loadErDiagramClass = () => new Promise((resolve, reject) => {
    window.require(['filter_dblab/codelab/erdiagram'], (mod) => {
        resolve(mod.ErDiagram);
    }, reject);
});

/**
 * Mount a full DBLab workspace into a container element.
 *
 * @param {HTMLElement} el Container element
 * @param {Object} cfg Parsed dblab-v1 configuration
 * @param {string} sqljsBase Base URL to thirdparty/sqljs
 */
export const mountWorkspace = async(el, cfg, sqljsBase) => {
    const strings = await loadStrings();
    const id = `dblab-${++seq}`;
    const activeDataset = getDataset(cfg.dataset || 'skola');
    const isReadonly = cfg.mode === 'readonly';
    const isErOnly = cfg.mode === 'er-only';
    const showSchemaTree = cfg.ui?.showSchemaTree !== false;
    const showErDiagram = cfg.ui?.showErDiagram !== false;
    const allowStepper = cfg.ui?.allowStepper !== false;
    const maxRows = cfg.ui?.maxRows || 500;

    const datasetOptions = listDatasets().map((d) => ({
        id: d.id,
        label: strings[d.nameKey] || d.id,
        selected: d.id === activeDataset.id,
    }));
    const presetOptions = PRESETS.map((p) => ({
        id: p.id,
        label: p.title,
    }));

    const {html, js} = await Templates.renderForPromise('filter_dblab/workspace', {
        id,
        starterSql: cfg.starterSql || 'SELECT * FROM ucenici LIMIT 10;',
        isReadonly,
        isErOnly,
        showSchemaTree,
        showErDiagram,
        allowStepper,
        datasets: datasetOptions,
        presets: presetOptions,
    });
    Templates.replaceNodeContents(el, html, js);

    const textarea = el.querySelector('[data-region="sql-input"]');
    const acList = el.querySelector('[data-region="ac-list"]');
    const output = el.querySelector('[data-region="sql-output"]');
    const schemaHost = el.querySelector('[data-region="schema-tree"]');
    const erHost = el.querySelector('[data-region="er-host"]');
    const erBtn = el.querySelector('[data-action="toggle-er"]');
    const runBtn = el.querySelector('[data-action="run"]');
    const stepBtn = el.querySelector('[data-action="step"]');
    const resetBtn = el.querySelector('[data-action="reset"]');
    const datasetSel = el.querySelector('[data-region="dataset-select"]');
    const presetSel = el.querySelector('[data-region="preset-select"]');
    const versionBadge = el.querySelector('[data-region="sqlite-version"]');
    const root = el.querySelector('.dblab-workspace');
    el.querySelector('[role="toolbar"]')?.append(fullscreenButton({root, label: strings.fullscreen,
        exitLabel: strings.exitfullscreen, className: 'btn btn-outline-secondary'}));

    let currentSeedSql = cfg.customSchemaSql || activeDataset.sql;
    let db = await createDatabase(sqljsBase, currentSeedSql);
    let schema = introspectDatabase(db);
    let erInstance = null;

    if (versionBadge) {
        versionBadge.textContent = `SQLite ${db.version()}`;
    }

    const syncSchemaUi = () => {
        schema = introspectDatabase(db);
        if (schemaHost) {
            renderSchemaTree(schemaHost, schema, textarea, strings);
        }
        if (erInstance) {
            erInstance.update('', schema.ddlSql);
        }
    };

    const ensureErMounted = async() => {
        if (!erHost) {
            return;
        }
        if (!erInstance) {
            const ErDiagram = await loadErDiagramClass();
            erInstance = new ErDiagram({
                host: erHost,
                editable: false,
                lockSetup: true,
                getSql: () => '',
                getSetup: () => schema.ddlSql,
            });
            await erInstance.init();
        } else {
            erInstance.update('', schema.ddlSql);
        }
    };

    syncSchemaUi();
    if (textarea && acList) {
        attachAutocomplete(textarea, acList, () => schema);
    }

    const runQuery = () => {
        if (!textarea || !output) {
            return;
        }
        const t0 = performance.now();
        try {
            const results = db.exec(textarea.value, maxRows);
            renderResultGrid(output, results, performance.now() - t0, strings);
            syncSchemaUi();
        } catch (err) {
            renderError(output, err);
        }
    };

    const resetDatabase = async(newSeedSql = currentSeedSql) => {
        currentSeedSql = newSeedSql;
        db.close();
        db = await createDatabase(sqljsBase, currentSeedSql);
        syncSchemaUi();
        if (output) {
            output.textContent = '';
        }
    };

    runBtn?.addEventListener('click', runQuery);
    stepBtn?.addEventListener('click', () => {
        if (!textarea || !output) {
            return;
        }
        try {
            renderStepperView(output, buildQuerySteps(db, textarea.value, maxRows), strings);
        } catch (err) {
            renderError(output, err);
        }
    });
    resetBtn?.addEventListener('click', () => resetDatabase());
    erBtn?.addEventListener('click', async() => {
        if (!erHost) {
            return;
        }
        const willShow = erHost.classList.contains('d-none');
        erHost.classList.toggle('d-none', !willShow);
        erBtn.setAttribute('aria-pressed', String(willShow));
        if (willShow) {
            await ensureErMounted();
        }
    });
    datasetSel?.addEventListener('change', async() => {
        const ds = getDataset(datasetSel.value);
        await resetDatabase(ds.sql);
    });
    presetSel?.addEventListener('change', async() => {
        const preset = getPreset(presetSel.value);
        if (!preset) {
            return;
        }
        const ds = getDataset(preset.dataset);
        if (datasetSel) {
            datasetSel.value = ds.id;
        }
        await resetDatabase(ds.sql);
        if (textarea) {
            textarea.value = preset.sql;
        }
        runQuery();
    });
    textarea?.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
            ev.preventDefault();
            runQuery();
        }
    });

    if (isErOnly && erHost) {
        erHost.classList.remove('d-none');
        await ensureErMounted();
    }
};
