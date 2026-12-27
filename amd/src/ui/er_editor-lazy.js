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
 * Editor of a conceptual ER model in Chen's notation (er-v1): elements to add, a drawing to move them on, a form for
 * the selected element, the translation to tables and the export as SVG, PNG and JSON.
 *
 * @module     filter_dblab/ui/er_editor-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {get_strings as getStrings} from 'core/str';
import {SCHEMA, checkModel, translate, GENERALIZATION_MODES} from '../engine/er_model-lazy';
import {renderSvg, describeModel, fill, navigateIndex, moveDelta} from '../engine/er_svg-lazy';
import {linkElements} from '../engine/er_link-lazy';
import {downloadFile} from './download-lazy';
import {h, buildForm} from './er_forms-lazy';
import {loadPresets, presetTaskKey, presetTitleKey, stringKeysOf} from '../samples-lazy';

const KEYS = ['ce_addentity', 'ce_addrelationship', 'ce_addgeneralization', 'ce_translate', 'ce_exportsvg', 'ce_exportpng',
    'ce_exportjson', 'ce_importjson', 'ce_elements', 'ce_name', 'ce_weak', 'ce_identifiedby', 'ce_attributes',
    'ce_addattribute', 'ce_newattribute', 'ce_attrname', 'ce_type', 'ce_key', 'ce_multi', 'ce_derived', 'ce_composite',
    'ce_remove', 'ce_ends', 'ce_addend', 'ce_entity', 'ce_card', 'ce_total', 'ce_role', 'ce_identifying', 'ce_parent',
    'ce_children', 'ce_disjoint', 'ce_delete', 'ce_noselection', 'ce_canvas', 'ce_importfailed', 'ce_newentity',
    'ce_newrelationship', 'ce_generalization', 'ce_mode', 'ce_mode_children', 'ce_mode_single', 'ce_mode_concrete',
    'ce_sql', 'ce_problems', 'ce_problem_schema', 'ce_problem_duplicateid', 'ce_problem_duplicatename',
    'ce_problem_nokey', 'ce_problem_noowner', 'ce_problem_relationship', 'ce_problem_generalization', 'ce_notes',
    'ce_note_derived', 'ce_note_overlapping', 'ce_needentities', 'ce_presets', 'ce_presetchoose', 'ce_confirmreplace',
    'ce_desc_disjoint', 'ce_desc_end', 'ce_desc_entity', 'ce_desc_generalization', 'ce_desc_identifying', 'ce_desc_noattrs',
    'ce_desc_overlapping', 'ce_desc_relationship', 'ce_desc_summary', 'ce_desc_title', 'ce_desc_total', 'ce_desc_totalgen',
    'ce_desc_weak', 'ce_kb_hint', 'ce_kb_hint_link', 'ce_kb_hint_move', 'ce_kb_linkcancel',
    'ce_kb_linked', 'ce_kb_linkinvalid', 'ce_kb_linkstart', 'ce_kb_moved', 'ce_kb_selected'];

const nextId = (prefix, model) => {
    const used = new Set([...model.entities, ...(model.relationships || []), ...(model.generalizations || [])].map((i) => i.id));
    let n = 1;
    while (used.has(`${prefix}${n}`)) {
        n++;
    }
    return `${prefix}${n}`;
};

/**
 * A model from text: er-v1 JSON, with the lists that the editor expects.
 *
 * @param {string} text
 * @returns {?Object} null when the text is not a model
 */
export const parseModel = (text) => {
    try {
        const model = JSON.parse(text);
        if (!model || model.schema !== SCHEMA || !Array.isArray(model.entities)) {
            return null;
        }
        model.relationships = model.relationships || [];
        model.generalizations = model.generalizations || [];
        return model;
    } catch (e) {
        return null;
    }
};

const emptyModel = () => ({schema: SCHEMA, entities: [], relationships: [], generalizations: []});

// The PNG of an SVG text, through a canvas.
const svgToPng = (svg, width, height) => new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
    image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('png')), 'image/png');
    };
    image.onerror = () => reject(new Error('png'));
    image.src = url;
});

/**
 * Mount the editor.
 *
 * @param {HTMLElement} el Container
 * @param {Object} [cfg] dblab-v1 configuration; cfg.model is an er-v1 model to start with, cfg.mode 'readonly' only shows it
 * @param {Function} [onModelChange] Called with the model after every change
 * @returns {Promise<{getModel: Function, setModel: Function}>}
 */
export const mountErEditor = async(el, cfg = {}, onModelChange = null) => {
    const presets = (await loadPresets(cfg.datalang || 'en')).filter((p) => p.language === 'er');
    const keys = [...KEYS, ...stringKeysOf(presets)];
    const vals = await getStrings(keys.map((key) => ({key, component: 'filter_dblab'})));
    const s = Object.fromEntries(keys.map((key, i) => [key, vals[i]]));
    let model = (cfg.model && cfg.model.schema === SCHEMA ? cfg.model : null) || emptyModel();
    let selected = null;
    // The element from which a link is being made with the keyboard.
    let linkFrom = null;
    let mode = 'children';
    const readonly = cfg.mode === 'readonly';
    // The class view and follow the teacher (see classlive.js) hear of the changes too.
    const listeners = [];
    let last = JSON.stringify(model);
    const onChange = (next) => {
        const now = JSON.stringify(model);
        if (now !== last) {
            last = now;
            listeners.forEach((callback) => callback());
        }
        if (onModelChange) {
            onModelChange(next);
        }
    };

    const canvas = h('div', {className: 'dblab-ce-canvas border rounded overflow-auto', tabIndex: 0});
    canvas.setAttribute('role', 'group');
    canvas.setAttribute('aria-label', s.ce_canvas);
    const list = h('div', {className: 'list-group list-group-flush mb-2'});
    const panel = h('div', {});
    const result = h('div', {className: 'mt-2', 'aria-live': 'polite'});
    // What the keyboard did (the element selected or moved), said to a screen reader.
    const keyStatus = h('div', {className: 'visually-hidden sr-only', role: 'status'});
    const task = h('p', {className: 'small mb-2'});
    const importInput = h('input', {type: 'file', accept: 'application/json,.json', className: 'd-none'});

    // The picture is not readable for a screen reader: the same model as sentences, outside the sight.
    const descId = `dblab-ce-desc-${Math.random().toString(36).slice(2, 8)}`;
    const description = h('div', {className: 'visually-hidden sr-only', id: descId});
    canvas.setAttribute('aria-describedby', descId);
    const keyHints = [s.ce_kb_hint].concat(readonly ? [] : [s.ce_kb_hint_move, s.ce_kb_hint_link]);
    const describe = () => {
        const summary = fill(s.ce_desc_summary, {entities: model.entities.length,
            relationships: (model.relationships || []).length, generalizations: (model.generalizations || []).length});
        const svgNode = canvas.querySelector('svg');
        if (svgNode) {
            svgNode.setAttribute('aria-label', summary);
        }
        const items = describeModel(model, s).map((line) => h('li', {text: line}));
        const hints = keyHints.map((text) => h('p', {text}));
        description.replaceChildren(h('p', {text: `${s.ce_desc_title}: ${summary}`}), h('ul', {}, ...items), ...hints);
    };
    const redraw = () => {
        canvas.innerHTML = renderSvg(model).svg;
        describe();
        canvas.querySelectorAll('[data-kind]').forEach((node) => {
            const active = selected && node.dataset.kind === selected.kind && node.dataset.id === selected.id;
            node.classList.toggle('dblab-ce-selected', Boolean(active));
            node.classList.toggle('dblab-ce-linkfrom', node.dataset.kind === linkFrom?.kind && node.dataset.id === linkFrom?.id);
        });
    };
    const drawList = () => {
        const rows = [['entity', model.entities], ['relationship', model.relationships], ['generalization', model.generalizations]];
        list.replaceChildren(...rows.flatMap(([kind, items]) => items.map((item) => {
            const id = item.id || item.parent;
            const parent = model.entities.find((e) => e.id === item.parent);
            const label = kind === 'generalization' ? `${s.ce_generalization}: ${parent?.name}` : item.name;
            const button = h('button', {type: 'button', className: 'list-group-item list-group-item-action py-1 small',
                text: label});
            button.setAttribute('aria-pressed', String(Boolean(selected && selected.kind === kind && selected.id === id)));
            button.classList.toggle('active', Boolean(selected && selected.kind === kind && selected.id === id));
            button.addEventListener('click', () => select(kind, id));
            return button;
        })));
    };
    const drawPanel = () => panel.replaceChildren(buildForm(model, selected, s, notify));
    /**
     * The model was changed by a form: draw again what depends on it.
     *
     * @param {string} kind 'soft' (the drawing only), 'hard' (the form too), 'hard-list' (the list too) or 'deleted'
     */
    function notify(kind) {
        if (kind === 'deleted') {
            selected = null;
            linkFrom = null;
        }
        redraw();
        if (onChange) {
            onChange(model);
        }
        if (kind !== 'soft') {
            drawList();
        }
        if (kind === 'hard' || kind === 'deleted') {
            drawPanel();
        }
    }
    /**
     * Select an element.
     *
     * @param {string} kind entity, relationship or generalization
     * @param {string} id
     */
    function select(kind, id) {
        selected = {kind, id};
        drawList();
        drawPanel();
        redraw();
    }

    const add = (kind) => {
        if (kind === 'entity') {
            const id = nextId('e', model);
            model.entities.push({id, name: s.ce_newentity, attributes: [{name: 'id', key: true}]});
            select('entity', id);
            onChange(model);
        } else if (kind === 'relationship') {
            const id = nextId('r', model);
            const ends = model.entities.slice(0, 2).map((entity, i) => ({entity: entity.id, card: i ? 'N' : '1'}));
            model.relationships.push({id, name: s.ce_newrelationship, ends, attributes: []});
            select('relationship', id);
            onChange(model);
        } else if (model.entities.length > 1) {
            const id = nextId('g', model);
            model.generalizations.push({id, parent: model.entities[0].id, children: [model.entities[1].id], disjoint: true});
            select('generalization', id);
            onChange(model);
        } else {
            showMessage(s.ce_needentities);
        }
    };

    const showMessage = (text, kind = 'warning') => {
        result.replaceChildren(h('div', {className: `alert alert-${kind} py-1 px-2 small mb-0`, role: 'status', text}));
    };

    const showTranslation = () => {
        const problems = checkModel(model);
        if (problems.length) {
            const items = problems.map((p) => h('li', {text: `${s[`ce_problem_${p.code}`]} ${p.detail || ''}`.trim()}));
            const box = h('div', {className: 'alert alert-warning py-1 px-2 small mb-0'}, s.ce_problems,
                h('ul', {className: 'mb-0'}, ...items));
            result.replaceChildren(box);
            return;
        }
        const modeSelect = h('select', {className: 'form-select form-select-sm w-auto d-inline-block ms-1'});
        GENERALIZATION_MODES.forEach((value) => {
            modeSelect.append(h('option', {value, text: s[`ce_mode_${value}`], selected: value === mode}));
        });
        modeSelect.addEventListener('change', () => {
            mode = modeSelect.value;
            showTranslation();
        });
        const {sql, notes} = translate(model, {generalization: mode});
        const noteList = notes.map((note) => {
            const [code, detail] = note.split(':');
            return h('li', {text: `${s[`ce_note_${code}`]} ${detail}`});
        });
        result.replaceChildren(
            h('label', {className: 'small'}, s.ce_mode, modeSelect),
            h('pre', {className: 'border rounded p-2 mb-1 small', text: sql}),
            noteList.length ? h('ul', {className: 'small mb-0'}, ...noteList) : h('span'));
    };

    const button = (label, onClick, kind = 'secondary') => {
        const node = h('button', {type: 'button', className: `btn btn-sm btn-${kind}`, text: label});
        node.addEventListener('click', onClick);
        return node;
    };
    const exportSvg = () => {
        const {svg} = renderSvg(model, {standalone: true});
        downloadFile('er-model.svg', svg, 'image/svg+xml');
    };
    const exportPng = async() => {
        const {svg, width, height} = renderSvg(model, {standalone: true});
        downloadFile('er-model.png', await svgToPng(svg, width, height), 'image/png');
    };
    const editing = readonly ? [] : [button(s.ce_addentity, () => add('entity'), 'primary'),
        button(s.ce_addrelationship, () => add('relationship')), button(s.ce_addgeneralization, () => add('generalization'))];
    const importing = readonly ? [] : [button(s.ce_importjson, () => importInput.click())];
    const toolbar = h('div', {className: 'd-flex flex-wrap gap-1 mb-2', role: 'toolbar'}, ...editing,
        button(s.ce_translate, showTranslation, 'success'), button(s.ce_exportsvg, exportSvg), button(s.ce_exportpng, exportPng),
        button(s.ce_exportjson, () => downloadFile('er-model.json', JSON.stringify(model, null, 2), 'application/json')),
        ...importing);
    importInput.addEventListener('change', async() => {
        const imported = importInput.files[0] ? parseModel(await importInput.files[0].text()) : null;
        importInput.value = '';
        if (!imported) {
            showMessage(s.ce_importfailed);
            return;
        }
        api.setModel(imported);
    });

    // Moving an entity, a relationship or a generalization with the pointer.
    canvas.addEventListener('pointerdown', (event) => {
        const node = event.target.closest('[data-kind]');
        if (!node || readonly) {
            return;
        }
        const kind = node.dataset.kind;
        const id = node.dataset.id;
        select(kind, id);
        const pool = {entity: model.entities, relationship: model.relationships, generalization: model.generalizations}[kind];
        const item = pool.find((candidate) => (candidate.id || candidate.parent) === id);
        // The drawing is made again on every move, so its matrix is asked for each time.
        const point = (e) => {
            const matrix = canvas.querySelector('svg').getScreenCTM().inverse();
            return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
        };
        const start = point(event);
        const origin = {x: item.x, y: item.y};
        const move = (e) => {
            const now = point(e);
            item.x = Math.round(origin.x + now.x - start.x);
            item.y = Math.round(origin.y + now.y - start.y);
            redraw();
        };
        const stop = () => {
            if (onChange) {
                onChange(model);
            }
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', stop);
        };
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', stop);
    });

    // Keyboard: arrows select the previous or next element, Alt + arrows move the selected one (Shift: finer).
    const parentName = (item) => model.entities.find((e) => e.id === item.parent)?.name;
    const elements = () => [['entity', model.entities], ['relationship', model.relationships],
        ['generalization', model.generalizations]].flatMap(([kind, items]) => (items || []).map((item) => ({
        kind, item, id: item.id || item.parent,
        label: kind === 'generalization' ? `${s.ce_generalization}: ${parentName(item)}` : item.name,
    })));
    const linkTo = (target) => {
        const names = {from: linkFrom.label, to: target.label};
        const joined = linkElements(model, linkFrom, target, {id: nextId('r', model), name: s.ce_newrelationship});
        linkFrom = null;
        if (joined) {
            select(joined.kind, joined.id);
            onChange(model);
        } else {
            redraw();
        }
        keyStatus.textContent = fill(joined ? s.ce_kb_linked : s.ce_kb_linkinvalid, names);
    };
    // L starts a link from the selected element, Enter ends it on the element selected then, Esc gives up.
    const linkKey = (event, current) => {
        const key = event.key.toLowerCase();
        if (readonly || event.altKey || !(key === 'l' ? current : linkFrom && ['enter', 'escape'].includes(key))) {
            return false;
        }
        event.preventDefault();
        event.stopPropagation();
        if (key === 'l') {
            linkFrom = current;
            redraw();
            keyStatus.textContent = fill(s.ce_kb_linkstart, {name: current.label});
        } else if (key === 'enter' && current) {
            linkTo(current);
        } else {
            linkFrom = null;
            redraw();
            keyStatus.textContent = s.ce_kb_linkcancel;
        }
        return true;
    };
    canvas.addEventListener('keydown', (event) => {
        if (event.target !== canvas || event.ctrlKey || event.metaKey) {
            return;
        }
        const all = elements();
        const index = all.findIndex((e) => selected && e.kind === selected.kind && e.id === selected.id);
        if (linkKey(event, all[index])) {
            return;
        }
        if (event.altKey) {
            const delta = moveDelta(event.key, event.shiftKey);
            if (!delta || index < 0 || readonly) {
                return;
            }
            event.preventDefault();
            all[index].item.x = Math.round(all[index].item.x + delta.dx);
            all[index].item.y = Math.round(all[index].item.y + delta.dy);
            redraw();
            onChange(model);
            keyStatus.textContent = fill(s.ce_kb_moved, {name: all[index].label, x: all[index].item.x, y: all[index].item.y});
            return;
        }
        const next = navigateIndex(event.key, index, all.length);
        if (next < 0) {
            return;
        }
        event.preventDefault();
        select(all[next].kind, all[next].id);
        keyStatus.textContent = fill(s.ce_kb_selected, {name: all[next].label, n: next + 1, total: all.length});
        canvas.querySelector('.dblab-ce-selected')?.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
    });

    // Examples of the plan: a task and a model which solves it.
    const presetSelect = h('select', {className: 'form-select form-select-sm w-auto'});
    presetSelect.setAttribute('aria-label', s.ce_presets);
    presetSelect.append(h('option', {value: '', text: s.ce_presetchoose}));
    presets.forEach((p) => {
        presetSelect.append(h('option', {value: p.id, text: s[presetTitleKey(p.id)]}));
    });
    presetSelect.addEventListener('change', () => {
        const preset = presets.find((p) => p.id === presetSelect.value);
        // A confirmation is needed before the work in the editor is replaced.
        // eslint-disable-next-line no-alert
        if (preset && (!model.entities.length || window.confirm(s.ce_confirmreplace))) {
            task.textContent = s[presetTaskKey(preset.id)];
            api.setModel(JSON.parse(JSON.stringify(preset.model)));
        }
        presetSelect.value = '';
    });
    // Seen by those who use the keyboard without a screen reader; a reader has the same text in the description.
    const visibleHint = h('p', {className: 'small text-muted mt-1 mb-0 d-none d-md-block', 'aria-hidden': 'true',
        text: keyHints.join(' ')});
    const side = readonly ? h('span')
        : h('div', {className: 'dblab-ce-side'}, h('h3', {className: 'fs-6', text: s.ce_elements}), list, panel);
    el.replaceChildren(h('div', {className: 'dblab-ce'}, toolbar, readonly ? h('span') : presetSelect, task, importInput,
        h('div', {className: 'dblab-ce-body d-flex flex-wrap gap-2'},
            h('div', {className: 'flex-grow-1', style: 'min-width: min(320px, 100%)'},
                canvas, visibleHint, description, keyStatus), side), result));
    const api = {
        getModel: () => model,
        setModel: (next) => {
            model = next;
            selected = null;
            linkFrom = null;
            result.replaceChildren();
            drawList();
            drawPanel();
            redraw();
            if (onChange) {
                onChange(model);
            }
        },
    };
    api.setModel(model);
    last = JSON.stringify(model);
    return {
        ...api,
        root: el,
        editable: !readonly,
        original: last,
        getState: () => JSON.stringify(model),
        onChange: (callback) => listeners.push(callback),
        setState: (json) => {
            api.setModel(parseModel(json) || emptyModel());
            last = JSON.stringify(model);
        },
    };
};
