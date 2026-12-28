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

import Notification from 'core/notification';
import Templates from 'core/templates';
import {createDatabase} from '../engine/sqlite_runner-lazy';
import {introspectDatabase} from '../engine/sqlddl_sqlite-lazy';
import {buildQuerySteps, splitQuery} from '../engine/query_stepper-lazy';
import {explainScript} from '../engine/query_plan-lazy';
import {evaluate, fromSql, listQueries} from '../engine/relalg-lazy';
import {createGuard, LIMIT_MS} from '../engine/sql_guard-lazy';
import {parseProblem} from '../engine/normalize-lazy';
import {findDataset, loadDataset, loadPresets} from '../samples-lazy';
import {attachBackupBar} from './backup_bar-lazy';
import {insertAtCursor, renderSchemaTree} from './schema_tree-lazy';
import {createSessions} from './sessions-lazy';
import {renderStepperView} from './stepper_view-lazy';
import {DEFAULT_SQL, readOptions, templateContext} from './workspace_options-lazy';
import {loadStrings} from './workspace_strings-lazy';
import {renderError, renderResultGrid} from './result_grid-lazy';
import {renderPlans} from './plan_view-lazy';
import {renderOrm} from './orm_view-lazy';
import {renderTests} from './tests_view-lazy';
import {parseTests, runTests} from '../engine/db_tests-lazy';
import {renderAlgebra} from './algebra_view-lazy';
import {renderAnalysis} from './normalize_view-lazy';
import {attachAutocomplete} from './autocomplete-lazy';
import {fullscreenButton} from '../fullscreen-lazy';
import {themeButton} from '../theme-lazy';

let seq = 0;

/** Delay before a run is announced, so that short ones do not flicker. */
const RUNNING_MS = 300;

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
    // The names in the examples and in the first query follow the data of the block, not the setting of the site.
    const activeDataset = findDataset(cfg.dataset, cfg.datalang || 'en');
    const sampleLang = activeDataset.lang;
    // The presets of the other language come with its first dataset.
    const presets = {en: [], sr: []};
    const [seedDataset, ownPresets] = await Promise.all([loadDataset(activeDataset), loadPresets(sampleLang)]);
    presets[sampleLang] = ownPresets;
    const strings = await loadStrings(ownPresets);
    const options = readOptions(cfg);
    const {isReadonly, isErOnly, maxRows, languages} = options;

    const {html, js} = await Templates.renderForPromise('filter_dblab/workspace', templateContext({
        id: `dblab-${++seq}`, cfg, options, dataset: activeDataset, presets: ownPresets, strings,
    }));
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
    const datasetSel = el.querySelector('[data-region="dataset-select"]');
    const presetSel = el.querySelector('[data-region="preset-select"]');
    const versionBadge = el.querySelector('[data-region="sqlite-version"]');
    const languageSel = el.querySelector('[data-region="language-select"]');
    const root = el.querySelector('.dblab-workspace');
    el.querySelector('[role="toolbar"]')?.append(themeButton({root, label: strings.toggletheme,
        names: {'vs': strings.theme_light, 'vs-dark': strings.theme_dark, 'hc-black': strings.theme_contrast},
        className: 'btn btn-outline-secondary'}), fullscreenButton({root, label: strings.fullscreen,
        exitLabel: strings.exitfullscreen, className: 'btn btn-outline-secondary'}));

    let currentSeedSql = cfg.customSchemaSql || seedDataset.sql;
    const firstDb = await createDatabase(sqljsBase, currentSeedSql);
    let schema = introspectDatabase(firstDb);
    let erInstance = null;
    // The editor holds SQL, relational algebra or a normalisation problem, each with its own text.
    let language = options.startLanguage;
    const texts = {};

    if (versionBadge) {
        versionBadge.textContent = `SQLite ${firstDb.version()}`;
    }

    const showError = (err) => {
        const message = err?.message || String(err);
        renderError(output, /database( table)? is locked/.test(message) ? `${message}. ${strings.lockedhint}` : message);
    };

    const guard = createGuard({sqljsBase, seed: currentSeedSql});
    const sessions = createSessions({db: firstDb, el, textarea, output, onSwitch: () => syncSchemaUi(), onError: showError,
        guard});
    const connection = sessions.connection;

    const syncSchemaUi = () => {
        sessions.sync();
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

    // What works with the database waits for the end of a trial. Reset, another database or another language ends it.
    const runButtons = el.querySelectorAll(['run', 'step', 'plan', 'orm', 'dbtests', 'toggle-sessions', 'export-sql',
        'export-file', 'import', 'from-sql'].map((name) => `[data-action="${name}"]`).join() + ', [data-session]');
    let trial = null;

    const endTrial = () => {
        clearTimeout(trial?.timer);
        trial = null;
        output?.removeAttribute('aria-busy');
        runButtons.forEach((btn) => {
            btn.disabled = false;
        });
    };

    /**
     * Do something with the database once a trial in the worker has shown that it ends.
     *
     * @param {Object[]} operations What will run, see sql_guard
     * @param {Function} action Does it
     */
    const whenSafe = async(operations, action) => {
        if (trial) {
            return;
        }
        const own = {timer: setTimeout(() => showMessage(strings.queryrunning, 'info'), RUNNING_MS)};
        trial = own;
        output.setAttribute('aria-busy', 'true');
        runButtons.forEach((btn) => {
            btn.disabled = true;
        });
        const session = sessions.active();
        const state = await guard.check(operations.map((operation) => ({session, ...operation})));
        if (trial !== own) {
            return;
        }
        endTrial();
        if (state === 'timeout') {
            showMessage(strings.querytimeout.replace('{$a}', LIMIT_MS / 1000), 'warning');
        } else if (state === 'ok') {
            action();
        }
    };

    const cancelTrial = () => {
        guard.cancel();
        endTrial();
    };

    const runAlgebra = (text) => {
        let queries = [];
        try {
            queries = listQueries(connection(), text);
        } catch (err) {
            showEngineError(err, 'raerr');
            return;
        }
        whenSafe(queries.map((sql) => ({type: 'exec', sql, maxRows})), () => {
            try {
                const started = performance.now();
                const evaluations = evaluate(connection(), text, maxRows);
                renderAlgebra(output, evaluations, performance.now() - started, strings);
            } catch (err) {
                showEngineError(err, 'raerr');
            }
        });
    };

    const runSql = (sql) => whenSafe([{type: 'exec', sql, maxRows}], () => {
        const t0 = performance.now();
        try {
            const results = connection().exec(sql, maxRows);
            renderResultGrid(output, results, performance.now() - t0, strings);
        } catch (err) {
            showError(err);
        }
        // Statements before a failing one have already run.
        syncSchemaUi();
    });

    const runQuery = () => {
        if (!textarea || !output || trial) {
            return;
        }
        if (language === 'ra') {
            runAlgebra(textarea.value);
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
        runSql(textarea.value);
    };

    const showPlan = () => {
        if (!textarea || !output) {
            return;
        }
        const sql = textarea.value;
        whenSafe([{type: 'plan', sql}], () => {
            try {
                const {plans, error} = explainScript(connection(), sql);
                renderPlans(output, plans, error, strings);
            } catch (err) {
                showError(err);
            }
            sessions.sync();
        });
    };

    const showTests = () => {
        if (!textarea || !output) {
            return;
        }
        const {tests, error} = parseTests(textarea.value);
        if (error) {
            renderTests(output, [], error, strings);
            return;
        }
        whenSafe([{type: 'tests', tests: tests.map(({action, check}) => ({action, check}))}], () => {
            // Only the saved data is copied: an open transaction of the student is not part of the tests.
            renderTests(output, runTests(() => connection().copy(), tests), '', strings);
        });
    };

    const showSteps = () => {
        if (!textarea || !output) {
            return;
        }
        const sql = textarea.value;
        whenSafe(splitQuery(sql).map((step) => ({type: 'exec', sql: step.sql, maxRows})), () => {
            try {
                renderStepperView(output, buildQuerySteps(connection(), sql, maxRows), strings);
            } catch (err) {
                showError(err);
            }
        });
    };

    const showOrm = () => {
        if (output) {
            renderOrm(output, introspectDatabase(connection()), strings);
        }
    };

    const replaceDatabase = (next, seed) => {
        cancelTrial();
        sessions.replace(next, seed);
        syncSchemaUi();
        if (output) {
            output.textContent = '';
        }
    };

    const resetDatabase = async(newSeedSql = currentSeedSql) => {
        currentSeedSql = newSeedSql;
        replaceDatabase(await createDatabase(sqljsBase, currentSeedSql), currentSeedSql);
    };

    // Only the dataset chosen last is opened, also when an earlier one takes longer to download.
    let opening = 0;
    const openDataset = async(id) => {
        const turn = ++opening;
        const entry = findDataset(id);
        const [dataset, list] = await Promise.all([loadDataset(entry), loadPresets(entry.lang)]);
        presets[entry.lang] = list;
        if (turn === opening) {
            await resetDatabase(dataset.sql);
        }
        return turn === opening;
    };

    const backup = attachBackupBar({el, sqljsBase, strings, connection, replaceDatabase, showMessage, showError});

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
        const dataset = findDataset(datasetSel?.value || activeDataset.id);
        const preset = presets[dataset.lang]
            .find((p) => (p.language || 'sql') === next && (next === 'fd' || p.dataset === dataset.id));
        return preset?.sql || '';
    };

    const switchLanguage = (next) => {
        if (next === language || !textarea || !output) {
            return;
        }
        cancelTrial();
        if (language === 'sql') {
            sessions.closeSecond();
            backup.hide();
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

    runBtn?.addEventListener('click', runQuery);
    stepBtn?.addEventListener('click', showSteps);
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
    datasetSel?.addEventListener('change', () => openDataset(datasetSel.value).catch(Notification.exception));
    presetSel?.addEventListener('change', async() => {
        const preset = ownPresets.find((p) => p.id === presetSel.value);
        if (!preset) {
            return;
        }
        if (datasetSel) {
            datasetSel.value = preset.dataset;
        }
        if (!await openDataset(preset.dataset)) {
            return;
        }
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
            if (state.d && datasetSel && datasetSel.value !== state.d && findDataset(state.d).id === state.d) {
                datasetSel.value = state.d;
                openDataset(state.d).catch(Notification.exception);
            }
            if (textarea && textarea.value !== state.t) {
                setEditor(state.t ?? '');
            }
            last = getState();
        },
    };
};
