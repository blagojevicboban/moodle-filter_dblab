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
 * @module     filter_dblab/ui/workspace-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';
import Templates from 'core/templates';
import {createDatabase} from '../engine/sqlite_runner-lazy';
import {introspectDatabase} from '../engine/sqlddl_sqlite-lazy';
import {buildQuerySteps} from '../engine/query_stepper-lazy';
import {explainScript} from '../engine/query_plan-lazy';
import {evaluate, fromSql} from '../engine/relalg-lazy';
import {parseProblem} from '../engine/normalize-lazy';
import {dumpSql, isSqliteFile, MAX_IMPORT_BYTES} from '../engine/backup-lazy';
import {datasetLang, getDataset, listDatasets} from '../datasets-lazy';
import {PRESETS, PRESET_GROUPS, getPreset, presetStringKeys, presetTitleKey, presetsOfLang} from '../presets-lazy';
import {renderError, renderResultGrid} from './result_grid-lazy';
import {renderPlans} from './plan_view-lazy';
import {renderOrm} from './orm_view-lazy';
import {renderTests} from './tests_view-lazy';
import {parseTests, runTests} from '../engine/db_tests-lazy';
import {renderAlgebra} from './algebra_view-lazy';
import {renderAnalysis} from './normalize_view-lazy';
import {downloadFile} from './download-lazy';
import {attachAutocomplete} from './autocomplete-lazy';
import {fullscreenButton} from '../fullscreen-lazy';
import {themeButton} from '../theme-lazy';

const LANGUAGES = ['sql', 'ra', 'fd'];
const DEFAULT_SQL = {en: 'SELECT * FROM students LIMIT 10;', sr: 'SELECT * FROM ucenici LIMIT 10;'};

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
            'dataset_biblioteka', 'dataset_bolnica', 'dataset_filmovi', 'dataset_kompanija', 'dataset_prodavnica',
            'dataset_skola', 'diffstatus', 'erdiagram', 'executedin', 'exitfullscreen', 'exportcsv', 'fdall3nf',
            'fdassumed', 'fdbcnf', 'fdclosure', 'fdcover', 'fdcovers', 'fddecomposition', 'fderr_decomposition',
            'fderr_dependency', 'fderr_relation', 'fderr_toolarge', 'fderr_unknownattr', 'fdform', 'fdkeys',
            'fdlossless', 'fdlost', 'fdno', 'fdnone', 'fdpartial', 'fdpreserved', 'fdtransitive', 'fdyes', 'fdyours',
            'fullscreen', 'importdone', 'importfailed', 'importtoolarge', 'indexes', 'lockedhint', 'notables',
            'theme_contrast', 'theme_dark', 'theme_light', 'toggletheme',
            'dbtests', 'dbtestsnote', 'dbtestspass', 'dbtestsfail', 'dbtestserr_check', 'dbtestserr_empty',
            'dbtestserr_rows', 'dbtestsreason_check', 'dbtestsreason_error', 'dbtestsreason_noerror', 'dbtestsreason_rows',
            'ormclasses', 'ormcolumn', 'ormdesc', 'ormerr_condition', 'ormerr_include', 'ormerr_order', 'ormerr_table',
            'ormerr_value', 'ormnavigations', 'ormnplus', 'ormoperator', 'ormorder', 'ormquery', 'ormtable', 'ormvalue',
            'plancovering', 'planempty', 'plannote', 'planscan', 'plansearch', 'planstatement', 'plansteps', 'plantemp',
            'datalang_en', 'datalang_sr', 'presetgroup_bp2', 'presetgroup_bp3', 'presetselect', 'queryok',
            'raerr_ambiguous', 'raerr_condition', 'raerr_degree', 'raerr_division', 'raerr_duplicate', 'raerr_empty',
            'raerr_rename', 'raerr_syntax', 'raerr_toolong', 'raerr_unknownattr', 'raerr_unknownrel',
            'raerr_unsupported', 'rasql', 'ratree', 'resetdb', 'rows', 'runsql', 'schematables', 'sqleditor',
            'stepempty', 'stepsql', 'toolbar', 'transactionopen', 'triggers', 'truncated', 'views',
            ...presetStringKeys(),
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
    textarea.dispatchEvent(new Event('change'));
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
            btn.className = 'btn btn-link btn-sm p-0 dblab-schema-col text-decoration-none font-monospace';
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

    for (const [label, names] of [
        [strings.views, schema.views], [strings.indexes, schema.indexes], [strings.triggers, schema.triggers],
    ]) {
        if (names.length) {
            const line = document.createElement('div');
            line.className = 'small fw-semibold text-muted mt-2 text-break';
            line.textContent = `${label}: ${names.join(', ')}`;
            host.appendChild(line);
        }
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
        pre.className = 'small dblab-code border rounded p-2 mb-2 font-monospace';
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
    window.require(['filter_dblab/codelab/erdiagram-lazy'], (mod) => {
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
    const activeDataset = getDataset(cfg.dataset, cfg.datalang || 'en');
    // The names in the examples and in the first query follow the data of the block, not the setting of the site.
    const sampleLang = datasetLang(activeDataset);
    const isReadonly = cfg.mode === 'readonly';
    const isErOnly = cfg.mode === 'er-only';
    const showSchemaTree = cfg.ui?.showSchemaTree !== false;
    const showErDiagram = cfg.ui?.showErDiagram !== false;
    const allowStepper = cfg.ui?.allowStepper !== false;
    const maxRows = cfg.ui?.maxRows || 500;
    const allowPlan = cfg.ui?.allowPlan !== false;
    const allowSessions = !isReadonly && cfg.ui?.allowSessions !== false;
    const allowBackup = !isReadonly && cfg.ui?.allowBackup !== false;
    const startLanguage = LANGUAGES.includes(cfg.language) ? cfg.language : 'sql';
    const canSwitch = !isReadonly && cfg.ui?.allowLanguages !== false;
    const offered = {sql: true, ra: cfg.ui?.allowAlgebra !== false, fd: cfg.ui?.allowNormalization !== false};
    const languages = LANGUAGES.filter((l) => l === startLanguage || (canSwitch && offered[l]));
    // Writing SQL as algebra needs the SQL editor, so an exercise limited to the algebra does not offer it.
    const allowFromSql = languages.includes('sql') && languages.includes('ra');

    const datasetOptions = listDatasets(sampleLang).map((d) => ({
        id: d.id,
        label: datasetLang(d) === sampleLang ? strings[d.nameKey] || d.id :
            `${strings[d.nameKey] || d.id} (${strings[`datalang_${datasetLang(d)}`]})`,
        selected: d.id === activeDataset.id,
    }));
    const presetOptions = presetsOfLang(sampleLang).filter((p) => languages.includes(p.language || 'sql')).map((p) => ({
        id: p.id,
        label: strings[presetTitleKey(p.id)],
    }));

    const presetGroups = PRESET_GROUPS.map((group) => ({
        label: strings[`presetgroup_${group}`],
        presets: presetOptions.filter((option) => PRESETS.find((p) => p.id === option.id).group === group),
    }));

    const {html, js} = await Templates.renderForPromise('filter_dblab/workspace', {
        id,
        starterSql: cfg.starterSql || (startLanguage === 'sql' ? DEFAULT_SQL[sampleLang] : ''),
        showLanguages: languages.length > 1,
        languages: languages.map((l) => ({id: l, [l]: true, selected: l === startLanguage})),
        allowAlgebra: languages.includes('ra'),
        allowFromSql,
        isReadonly,
        isErOnly,
        showSchemaTree,
        showErDiagram,
        allowStepper,
        allowPlan,
        allowSessions,
        allowBackup,
        datasets: datasetOptions,
        presetGroups: presetGroups.filter((group) => group.presets.length),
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
    const planBtn = el.querySelector('[data-action="plan"]');
    const testsBtn = el.querySelector('[data-action="dbtests"]');
    const ormBtn = el.querySelector('[data-action="orm"]');
    const sessionsBtn = el.querySelector('[data-action="toggle-sessions"]');
    const sessionBar = el.querySelector('[data-region="session-bar"]');
    const txBadge = el.querySelector('[data-region="tx-badge"]');
    const backupBtn = el.querySelector('[data-action="toggle-backup"]');
    const backupBar = el.querySelector('[data-region="backup-bar"]');
    const importInput = el.querySelector('[data-region="import-file"]');
    const datasetSel = el.querySelector('[data-region="dataset-select"]');
    const presetSel = el.querySelector('[data-region="preset-select"]');
    const versionBadge = el.querySelector('[data-region="sqlite-version"]');
    const languageSel = el.querySelector('[data-region="language-select"]');
    const root = el.querySelector('.dblab-workspace');
    el.querySelector('[role="toolbar"]')?.append(themeButton({root, label: strings.toggletheme,
        names: {'vs': strings.theme_light, 'vs-dark': strings.theme_dark, 'hc-black': strings.theme_contrast},
        className: 'btn btn-outline-secondary'}), fullscreenButton({root, label: strings.fullscreen,
        exitLabel: strings.exitfullscreen, className: 'btn btn-outline-secondary'}));

    let currentSeedSql = cfg.customSchemaSql || activeDataset.sql;
    let db = await createDatabase(sqljsBase, currentSeedSql);
    let schema = introspectDatabase(db);
    let erInstance = null;
    // Session A is db itself; session B is a second connection to the same database, opened on demand.
    let second = null;
    let active = 0;
    const drafts = [null, null];
    const outputs = [[], []];
    // The editor holds SQL, relational algebra or a normalisation problem, each with its own text.
    let language = startLanguage;
    const texts = {};

    if (versionBadge) {
        versionBadge.textContent = `SQLite ${db.version()}`;
    }

    const connection = () => active === 1 ? second : db;

    const syncTransactionUi = () => {
        const open = [db, second].map((c) => Boolean(c) && c.inTransaction());
        txBadge?.classList.toggle('d-none', !open[active]);
        sessionBar?.querySelectorAll('[data-session]').forEach((btn) => {
            const index = Number(btn.dataset.session);
            btn.classList.toggle('btn-primary', index === active);
            btn.classList.toggle('btn-outline-secondary', index !== active);
            btn.setAttribute('aria-pressed', String(index === active));
            btn.querySelector('[data-region="session-tx"]').classList.toggle('d-none', !open[index]);
        });
    };

    const syncSchemaUi = () => {
        syncTransactionUi();
        try {
            schema = introspectDatabase(connection());
        } catch (err) {
            // The other session holds a lock which stops reading: keep the last schema.
            return;
        }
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
        attachAutocomplete(textarea, acList, () => {
            if (language === 'sql') {
                return schema;
            }
            return {noKeywords: true, tables: language === 'ra' ? schema.tables : []};
        });
    }

    const showError = (err) => {
        const message = err?.message || String(err);
        renderError(output, /database( table)? is locked/.test(message) ? `${message}. ${strings.lockedhint}` : message);
    };

    const showEngineError = (err, prefix) => {
        const message = strings[`${prefix}_${err?.code}`];
        if (message) {
            renderError(output, `${message} ${err.detail}`.trim());
        } else {
            showError(err);
        }
    };

    const showMessage = (text, kind = 'success') => {
        const box = document.createElement('div');
        box.className = `alert alert-${kind} py-1 px-2 mb-0 small`;
        box.setAttribute('role', 'status');
        box.textContent = text;
        output.replaceChildren(box);
    };

    const runQuery = () => {
        if (!textarea || !output) {
            return;
        }
        if (language === 'ra') {
            try {
                const started = performance.now();
                const evaluations = evaluate(connection(), textarea.value, maxRows);
                renderAlgebra(output, evaluations, performance.now() - started, strings);
            } catch (err) {
                showEngineError(err, 'raerr');
            }
            return;
        }
        if (language === 'fd') {
            try {
                renderAnalysis(output, parseProblem(textarea.value), strings);
            } catch (err) {
                showEngineError(err, 'fderr');
            }
            return;
        }
        const t0 = performance.now();
        try {
            const results = connection().exec(textarea.value, maxRows);
            renderResultGrid(output, results, performance.now() - t0, strings);
        } catch (err) {
            showError(err);
        }
        // Statements before a failing one have already run.
        syncSchemaUi();
    };

    const showPlan = () => {
        if (!textarea || !output) {
            return;
        }
        try {
            const {plans, error} = explainScript(connection(), textarea.value);
            renderPlans(output, plans, error, strings);
        } catch (err) {
            showError(err);
        }
        syncTransactionUi();
    };

    const showTests = () => {
        if (!textarea || !output) {
            return;
        }
        const {tests, error} = parseTests(textarea.value);
        // Only the saved data is copied: an open transaction of the student is not part of the tests.
        renderTests(output, error ? [] : runTests(() => connection().copy(), tests), error, strings);
    };

    const showOrm = () => {
        if (output) {
            renderOrm(output, introspectDatabase(connection()), strings);
        }
    };

    const showSession = (index) => {
        if (index === active || !textarea || !output) {
            return;
        }
        drafts[active] = textarea.value;
        outputs[active] = [...output.childNodes];
        active = index;
        textarea.value = drafts[active] ?? textarea.value;
        output.replaceChildren(...outputs[active]);
        syncSchemaUi();
    };

    const closeSecondSession = () => {
        showSession(0);
        second?.close();
        second = null;
        drafts[1] = null;
        outputs[1] = [];
        sessionBar?.classList.add('d-none');
        sessionsBtn?.setAttribute('aria-pressed', 'false');
    };

    const replaceDatabase = (next) => {
        closeSecondSession();
        db.close();
        db = next;
        syncSchemaUi();
        if (output) {
            output.textContent = '';
        }
    };

    const resetDatabase = async(newSeedSql = currentSeedSql) => {
        currentSeedSql = newSeedSql;
        replaceDatabase(await createDatabase(sqljsBase, currentSeedSql));
    };

    const toggleSecondSession = () => {
        if (second) {
            closeSecondSession();
            syncSchemaUi();
            return;
        }
        try {
            second = db.openSession();
        } catch (err) {
            showError(err);
            return;
        }
        sessionBar.classList.remove('d-none');
        sessionsBtn.setAttribute('aria-pressed', 'true');
        syncTransactionUi();
    };

    const exportDatabase = (format) => {
        try {
            if (connection().inTransaction()) {
                showMessage(strings.transactionopen, 'warning');
            } else if (format === 'sql') {
                downloadFile('dblab-backup.sql', dumpSql(connection()), 'application/sql;charset=utf-8');
            } else {
                downloadFile('dblab-backup.sqlite', connection().exportBytes(), 'application/vnd.sqlite3');
            }
        } catch (err) {
            showError(err);
        }
    };

    const importDatabase = async(file) => {
        if (file.size > MAX_IMPORT_BYTES) {
            showMessage(strings.importtoolarge, 'danger');
            return;
        }
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const seed = isSqliteFile(bytes) ? bytes : new TextDecoder().decode(bytes);
            replaceDatabase(await createDatabase(sqljsBase, seed));
            showMessage(strings.importdone);
        } catch (err) {
            // The current database stays when the file cannot be read.
            showMessage(`${strings.importfailed} ${err?.message || err}`, 'danger');
        }
    };

    const setEditor = (value) => {
        textarea.value = value;
        // Whoever mirrors the editor, such as a quiz question, has to hear of this too.
        textarea.dispatchEvent(new Event('change'));
    };

    const syncLanguageUi = () => {
        el.querySelectorAll('[data-only]').forEach((node) => {
            node.classList.toggle('d-none', node.dataset.only !== language);
        });
    };

    const exampleFor = (next) => {
        const dataset = datasetSel?.value || activeDataset.id;
        const preset = PRESETS.find((p) => (p.language || 'sql') === next && (next === 'fd' || p.dataset === dataset));
        return preset?.sql || '';
    };

    const switchLanguage = (next) => {
        if (next === language || !textarea || !output) {
            return;
        }
        if (language === 'sql') {
            closeSecondSession();
            backupBar?.classList.add('d-none');
            backupBtn?.setAttribute('aria-pressed', 'false');
        }
        texts[language] = textarea.value;
        language = next;
        if (languageSel) {
            languageSel.value = next;
        }
        setEditor(texts[next] ?? exampleFor(next));
        output.textContent = '';
        syncLanguageUi();
        syncSchemaUi();
    };

    syncLanguageUi();
    languageSel?.addEventListener('change', () => switchLanguage(languageSel.value));
    el.querySelectorAll('[data-insert]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const snippet = btn.dataset.insert;
            insertAtCursor(textarea, snippet);
            if (snippet.endsWith(']')) {
                textarea.setSelectionRange(textarea.selectionStart - 1, textarea.selectionStart - 1);
            }
        });
    });
    el.querySelector('[data-action="from-sql"]')?.addEventListener('click', () => {
        try {
            setEditor(fromSql(texts.sql ?? cfg.starterSql ?? DEFAULT_SQL[sampleLang]));
            runQuery();
        } catch (err) {
            showEngineError(err, 'raerr');
        }
    });

    planBtn?.addEventListener('click', showPlan);
    ormBtn?.addEventListener('click', showOrm);
    testsBtn?.addEventListener('click', showTests);
    sessionsBtn?.addEventListener('click', toggleSecondSession);
    sessionBar?.querySelectorAll('[data-session]').forEach((btn) => {
        btn.addEventListener('click', () => showSession(Number(btn.dataset.session)));
    });
    backupBtn?.addEventListener('click', () => {
        const hidden = backupBar.classList.toggle('d-none');
        backupBtn.setAttribute('aria-pressed', String(!hidden));
    });
    el.querySelector('[data-action="export-sql"]')?.addEventListener('click', () => exportDatabase('sql'));
    el.querySelector('[data-action="export-file"]')?.addEventListener('click', () => exportDatabase('sqlite'));
    el.querySelector('[data-action="import"]')?.addEventListener('click', () => importInput.click());
    importInput?.addEventListener('change', async() => {
        const file = importInput.files[0];
        importInput.value = '';
        if (file) {
            await importDatabase(file);
        }
    });

    runBtn?.addEventListener('click', runQuery);
    stepBtn?.addEventListener('click', () => {
        if (!textarea || !output) {
            return;
        }
        try {
            renderStepperView(output, buildQuerySteps(connection(), textarea.value, maxRows), strings);
        } catch (err) {
            showError(err);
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
            switchLanguage(preset.language || 'sql');
            setEditor(preset.sql);
        }
        if (!preset.manual) {
            runQuery();
        }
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

    // What the class view and follow the teacher need (see classlive.js): the text of the editor, its language and dataset.
    const listeners = [];
    const getState = () => JSON.stringify({l: language, d: datasetSel?.value || activeDataset.id, t: textarea?.value ?? ''});
    let last = getState();
    const changed = () => {
        const now = getState();
        if (now !== last) {
            last = now;
            listeners.forEach((callback) => callback());
        }
    };
    textarea?.addEventListener('input', changed);
    textarea?.addEventListener('change', changed);
    datasetSel?.addEventListener('change', changed);
    languageSel?.addEventListener('change', changed);
    return {
        root,
        editable: !isReadonly && Boolean(textarea),
        original: last,
        getState,
        onChange: (callback) => listeners.push(callback),
        setState: (json) => {
            const state = JSON.parse(json);
            if (state.l && state.l !== language && languages.includes(state.l)) {
                switchLanguage(state.l);
            }
            if (state.d && datasetSel && datasetSel.value !== state.d && getDataset(state.d)) {
                datasetSel.value = state.d;
                resetDatabase(getDataset(state.d).sql);
            }
            if (textarea && textarea.value !== state.t) {
                setEditor(state.t ?? '');
            }
            last = getState();
        },
    };
};
