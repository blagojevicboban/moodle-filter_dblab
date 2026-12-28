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
 * Workspace of the non-relational models: documents (MongoDB syntax), key-value (Redis commands) and graph (Cypher).
 * The databases live in the browser, like the SQLite one; Reset builds the dataset again.
 *
 * @module     filter_dblab/ui/nosql_workspace-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Notification from 'core/notification';
import {getStrings} from 'core/str';
import Templates from 'core/templates';
import {createNosql} from '../engine/nosql/nosql_database-lazy';
import {format} from '../engine/nosql/values-lazy';
import {formatCell} from '../engine/nosql/graph_engine-lazy';
import {NOSQL_DATASET_INDEX, langFirst, loadDataset, loadNosqlPresets, nosqlPresetTitleKey} from '../samples-lazy';
import {renderResultGrid, renderError} from './result_grid-lazy';
import {renderGraph} from './graph_view-lazy';
import {attachAutocomplete} from './autocomplete-lazy';
import {nosqlComplete, completionSummary} from './nosql_complete-lazy';
import {fullscreenButton} from '../fullscreen-lazy';
import {themeButton} from '../theme-lazy';

const BASE_KEYS = [
    'executedin', 'exitfullscreen', 'fullscreen', 'exportcsv', 'queryok', 'rows', 'rows_few', 'rows_one',
    'truncated', 'theme_contrast', 'theme_dark',
    'theme_light', 'toggletheme',
    'nosql_collections', 'nosql_documents', 'nosql_editor_document', 'nosql_editor_graph', 'nosql_editor_kv',
    'nosql_empty', 'nosql_engine_document', 'nosql_engine_graph', 'nosql_engine_kv', 'nosql_graphcaption',
    'nosql_graphmarked', 'nosql_graphtext', 'nosql_help_document',
    'nosql_help_graph', 'nosql_help_kv', 'nosql_keys', 'nosql_labels', 'nosql_nodocuments', 'nosql_types',
    'nosql_stat_labelsAdded', 'nosql_stat_nodesCreated', 'nosql_stat_nodesDeleted', 'nosql_stat_propsSet',
    'nosql_stat_relsCreated', 'nosql_stat_relsDeleted',
];

const MODELS = ['document', 'kv', 'graph'];

let seq = 0;
const cachedStrings = {};

const loadStrings = async(presets) => {
    const wanted = [...BASE_KEYS, 'datalang_en', 'datalang_sr', ...NOSQL_DATASET_INDEX.map((d) => d.nameKey),
        ...presets.map((p) => nosqlPresetTitleKey(p.id))];
    // A page can have blocks of several models, and each brings the titles of its presets.
    const keys = [...new Set(wanted)].filter((key) => !(key in cachedStrings));
    if (keys.length) {
        const vals = await getStrings(keys.map((key) => ({key, component: 'filter_dblab'})));
        keys.forEach((k, i) => {
            cachedStrings[k] = vals[i];
        });
    }
    return cachedStrings;
};

const insertAtCursor = (textarea, snippet) => {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    textarea.focus();
    textarea.dispatchEvent(new Event('input'));
};

const chip = (text, title, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-link btn-sm p-0 text-start font-monospace';
    button.textContent = text;
    if (title) {
        button.title = title;
    }
    button.addEventListener('click', onClick);
    return button;
};

const section = (host, title, items, insert, headInsert = null) => {
    const heading = document.createElement('div');
    heading.className = 'small fw-semibold mt-2';
    if (headInsert) {
        heading.append(chip(title, '', () => insert(headInsert)));
    } else {
        heading.textContent = title;
    }
    const list = document.createElement('ul');
    list.className = 'list-unstyled mb-0 ps-2 small';
    for (const item of items) {
        const li = document.createElement('li');
        li.className = 'd-flex justify-content-between gap-1';
        li.append(chip(item.name, item.title, () => insert(item.insert ?? item.name)));
        const meta = document.createElement('span');
        meta.className = 'text-muted dblab-schema-meta';
        meta.textContent = item.meta;
        li.append(meta);
        list.append(li);
    }
    host.append(heading, list);
};

const renderSchema = (host, model, db, textarea, strings) => {
    host.textContent = '';
    const insert = (text) => insertAtCursor(textarea, text);
    const summary = db.summary();
    if (!summary.length) {
        const empty = document.createElement('p');
        empty.className = 'text-muted small mb-0 p-2';
        empty.textContent = strings.nosql_empty;
        host.append(empty);
        return;
    }
    if (model === 'document') {
        for (const c of summary) {
            section(host, `${c.name} (${c.count})`, c.fields.map((f) => ({name: f, meta: '', insert: f})), insert, `db.${c.name}`);
        }
    } else if (model === 'kv') {
        section(host, strings.nosql_keys, summary.map((k) => ({name: k.key, meta: `${k.type} ${k.size}`, insert: k.key})), insert);
    } else {
        section(host, strings.nosql_labels, db.impl.describe().labels.map((l) => ({name: l.name, meta: String(l.count),
            insert: `:${l.name}`})), insert);
        section(host, strings.nosql_types, db.impl.describe().types.map((t) => ({name: t.name, meta: String(t.count),
            insert: `:${t.name}`})), insert);
    }
};

const plain = (v) => (typeof v === 'string' ? v : formatCell(v));

const pre = (text, extra = '') => {
    const node = document.createElement('pre');
    node.className = `dblab-nosql-doc border rounded p-2 mb-1 small ${extra}`.trim();
    node.textContent = text;
    return node;
};

const statsLine = (stats, strings) => Object.keys(stats ?? {}).filter((k) => stats[k] > 0)
    .map((k) => `${strings[`nosql_stat_${k}`]}: ${stats[k]}`).join(', ');

const collectMarks = (value, marks) => {
    if (Array.isArray(value)) {
        value.forEach((v) => collectMarks(v, marks));
    } else if (value && typeof value === 'object' && value.kind === 'node') {
        marks.nodes.add(value.id);
    } else if (value && typeof value === 'object' && value.kind === 'rel') {
        marks.rels.add(value.id);
    }
};

const renderOne = (block, r, model, strings, maxRows) => {
    switch (r.kind) {
        case 'docs': {
            const note = document.createElement('div');
            note.className = 'small text-muted mb-1';
            note.textContent = r.docs.length ? `${strings.nosql_documents}: ${r.docs.length}` : strings.nosql_nodocuments;
            block.append(note);
            r.docs.slice(0, maxRows).forEach((d) => block.append(pre(format(d))));
            if (r.docs.length > maxRows) {
                const more = document.createElement('div');
                more.className = 'small text-muted';
                more.textContent = `${strings.truncated}: ${maxRows} / ${r.docs.length}`;
                block.append(more);
            }
            break;
        }
        case 'value':
            block.append(pre(r.value === undefined ? 'undefined' : format(r.value)));
            break;
        case 'text':
            block.append(pre(r.text === '' ? strings.nosql_nodocuments : r.text));
            break;
        case 'table': {
            const holder = document.createElement('div');
            renderResultGrid(holder, [{columns: r.columns, values: r.rows.slice(0, maxRows).map((row) => row.map(plain)),
                truncated: r.rows.length > maxRows}], 0, strings);
            holder.querySelector('.dblab-timing')?.remove();
            block.append(holder);
            const line = statsLine(r.stats, strings);
            if (line) {
                const note = document.createElement('div');
                note.className = 'small text-muted';
                note.textContent = line;
                block.append(note);
            }
            break;
        }
        case 'summary': {
            const line = statsLine(r.stats, strings);
            const ok = document.createElement('div');
            ok.className = 'alert alert-success py-1 px-2 mb-0 small';
            ok.textContent = line || strings.queryok;
            block.append(ok);
            break;
        }
        default: {
            const box = document.createElement('div');
            box.className = 'alert alert-danger py-1 px-2 mb-0 small font-monospace';
            box.setAttribute('role', 'alert');
            box.textContent = model === 'kv' ? `(error) ${r.message}` : r.message;
            block.append(box);
        }
    }
};

/**
 * Mount the workspace of a non-relational exercise.
 *
 * @param {HTMLElement} el Container of the exercise
 * @param {Object} cfg dblab-v1 configuration: model (document, kv, graph), dataset, starterSql, customSchemaSql, mode, ui
 * @returns {Promise<Object>} What the class view and follow the teacher need (see classlive.js)
 */
export const mountNosqlWorkspace = async(el, cfg) => {
    const model = MODELS.includes(cfg.model) ? cfg.model : 'document';
    const ofModel = NOSQL_DATASET_INDEX.filter((d) => d.model === model);
    const first = ofModel.find((d) => d.id === cfg.dataset) ?? langFirst(ofModel, cfg.datalang || 'en')[0];
    const isReadonly = cfg.mode === 'readonly';
    const maxRows = cfg.ui?.maxRows || 100;
    // The examples follow the data of the block, not the setting of the site.
    const sampleLang = first.lang;
    const [firstData, presets] = await Promise.all([loadDataset(first), loadNosqlPresets(model, sampleLang)]);
    const strings = await loadStrings(presets);
    const starterText = cfg.starterSql ?? cfg.sql ?? presets.find((p) => p.dataset === first.id)?.text ?? '';
    const id = `dblab-nosql-${++seq}`;

    const {html, js} = await Templates.renderForPromise('filter_dblab/nosql_workspace', {
        id, model,
        modelLabel: strings[`nosql_engine_${model}`],
        editorLabel: strings[`nosql_editor_${model}`],
        helpText: strings[`nosql_help_${model}`],
        starterText,
        isReadonly,
        showSchemaTree: cfg.ui?.showSchemaTree !== false,
        schemaTitle: strings[{kv: 'nosql_keys', graph: 'nosql_labels'}[model] ?? 'nosql_collections'],
        showGraph: model === 'graph' && cfg.ui?.showGraph !== false,
        datasets: langFirst(ofModel, sampleLang).map((d) => ({id: d.id, selected: d.id === first.id,
            label: d.lang === sampleLang ? strings[d.nameKey] :
                `${strings[d.nameKey]} (${strings[`datalang_${d.lang}`]})`})),
        presets: presets.map((p) => ({id: p.id, label: strings[nosqlPresetTitleKey(p.id)]})),
    });
    Templates.replaceNodeContents(el, html, js);

    const root = el.querySelector('.dblab-workspace');
    const textarea = el.querySelector('[data-region="sql-input"]');
    const output = el.querySelector('[data-region="sql-output"]');
    const schemaHost = el.querySelector('[data-region="schema-tree"]');
    const graphHost = el.querySelector('[data-region="graph-host"]');
    const datasetSel = el.querySelector('[data-region="dataset-select"]');
    const presetSel = el.querySelector('[data-region="preset-select"]');
    const graphBtn = el.querySelector('[data-action="toggle-graph"]');
    el.querySelector('[role="toolbar"]')?.append(themeButton({root, label: strings.toggletheme,
        names: {'vs': strings.theme_light, 'vs-dark': strings.theme_dark, 'hc-black': strings.theme_contrast},
        className: 'btn btn-outline-secondary'}), fullscreenButton({root, label: strings.fullscreen,
        exitLabel: strings.exitfullscreen, className: 'btn btn-outline-secondary'}));

    let dataset = first;
    let script = firstData.script;
    let db = null;
    let showGraph = true;
    let marks = {nodes: new Set(), rels: new Set()};

    const drawGraph = () => {
        if (!graphHost) {
            return;
        }
        graphHost.classList.toggle('d-none', !showGraph);
        const snapshot = db.impl.snapshot();
        renderGraph(graphHost, snapshot, marks, strings.nosql_graphcaption.replace('{$a->nodes}', String(snapshot.nodes.length))
            .replace('{$a->rels}', String(snapshot.rels.length)),
            {title: strings.nosql_graphtext, marked: strings.nosql_graphmarked});
    };

    const refresh = () => {
        if (schemaHost) {
            renderSchema(schemaHost, model, db, textarea, strings);
        }
        drawGraph();
    };

    const resetDatabase = () => {
        db = createNosql(model);
        db.load(cfg.customSchemaSql || script);
        marks = {nodes: new Set(), rels: new Set()};
        output.textContent = '';
        refresh();
    };

    // The dataset is another one at once; its script may have to be downloaded, and only the one chosen last is opened.
    const openDataset = async(id) => {
        dataset = ofModel.find((d) => d.id === id) ?? dataset;
        const wanted = dataset;
        if (datasetSel) {
            datasetSel.value = dataset.id;
        }
        const data = await loadDataset(wanted);
        if (wanted === dataset) {
            script = data.script;
            resetDatabase();
        }
    };

    const run = () => {
        const started = performance.now();
        let results;
        try {
            results = db.run(textarea.value);
        } catch (err) {
            renderError(output, err);
            return;
        }
        output.textContent = '';
        const timing = document.createElement('div');
        timing.className = 'dblab-timing small text-muted mb-1';
        timing.textContent = `${strings.executedin} ${(performance.now() - started).toFixed(1)} ms`;
        output.append(timing);
        const found = {nodes: new Set(), rels: new Set()};
        for (const r of results) {
            const block = document.createElement('div');
            block.className = 'mb-2';
            if (results.length > 1 || model === 'kv') {
                const head = document.createElement('div');
                head.className = 'small text-muted font-monospace text-truncate';
                head.textContent = `> ${r.src}`;
                head.title = r.src;
                block.append(head);
            }
            renderOne(block, r, model, strings, maxRows);
            if (r.kind === 'table') {
                r.rows.forEach((row) => collectMarks(row, found));
            }
            output.append(block);
        }
        marks = found;
        refresh();
    };

    const setEditor = (text) => {
        textarea.value = text;
        textarea.dispatchEvent(new Event('input'));
    };

    el.querySelector('[data-action="run"]')?.addEventListener('click', run);
    el.querySelector('[data-action="reset"]')?.addEventListener('click', resetDatabase);
    graphBtn?.addEventListener('click', () => {
        showGraph = !showGraph;
        graphBtn.setAttribute('aria-pressed', String(showGraph));
        drawGraph();
    });
    datasetSel?.addEventListener('change', () => {
        openDataset(datasetSel.value).catch(Notification.exception);
        setEditor(presets.find((p) => p.dataset === dataset.id)?.text ?? '');
    });
    presetSel?.addEventListener('change', async() => {
        const preset = presets.find((p) => p.id === presetSel.value);
        if (preset) {
            await openDataset(preset.dataset);
            setEditor(preset.text);
        }
    });
    const acList = el.querySelector('[data-region="ac-list"]');
    if (acList && !textarea.readOnly) {
        const summaryOf = () => (db ? completionSummary(model, db) : []);
        attachAutocomplete(textarea, acList, () => null, (text, pos) => nosqlComplete(model, summaryOf(), text, pos));
    }
    textarea.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
            ev.preventDefault();
            run();
        }
    });
    resetDatabase();

    // What the class view and follow the teacher need (see classlive.js): the text of the editor and the dataset.
    const listeners = [];
    const getState = () => JSON.stringify({d: dataset.id, t: textarea.value});
    let last = getState();
    const changed = () => {
        const now = getState();
        if (now !== last) {
            last = now;
            listeners.forEach((callback) => callback());
        }
    };
    textarea.addEventListener('input', changed);
    datasetSel?.addEventListener('change', changed);
    return {
        root,
        editable: !isReadonly,
        original: last,
        getState,
        onChange: (callback) => listeners.push(callback),
        setState: (json) => {
            const state = JSON.parse(json);
            if (state.d && state.d !== dataset.id && ofModel.some((d) => d.id === state.d)) {
                openDataset(state.d).catch(Notification.exception);
            }
            if (textarea.value !== (state.t ?? '')) {
                textarea.value = state.t ?? '';
            }
            last = getState();
        },
    };
};
