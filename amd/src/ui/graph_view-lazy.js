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
 * Picture of a property graph: nodes as circles with the name, relationships as arrows with the type. The layout is a
 * small force simulation with a fixed number of steps, so the same graph always gets the same picture.
 *
 * @module     filter_dblab/ui/graph_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const SVG = 'http://www.w3.org/2000/svg';
const WIDTH = 720;
const HEIGHT = 380;
const RADIUS = 20;
const PALETTE = ['#4f81bd', '#e07b39', '#5aa469', '#9b59b6', '#c0504d', '#2aa5a5', '#b59b2a'];
const NAME_KEYS = ['ime', 'naziv', 'naslov', 'name', 'title'];

const el = (name, attrs = {}, text = null) => {
    const node = document.createElementNS(SVG, name);
    for (const k of Object.keys(attrs)) {
        node.setAttribute(k, String(attrs[k]));
    }
    if (text !== null) {
        node.textContent = text;
    }
    return node;
};

/**
 * What a node is called in the picture: a name-like property, else the first property, else the first label.
 *
 * @param {Object} node Node of the graph
 * @returns {string}
 */
export const nodeCaption = (node) => {
    const key = NAME_KEYS.find((k) => node.props[k] !== undefined);
    const value = key ? node.props[key] : Object.values(node.props)[0];
    const text = value === undefined ? (node.labels[0] ?? String(node.id)) : String(value);
    return text.length > 12 ? `${text.slice(0, 11)}…` : text;
};

/**
 * Place the nodes. Start on a circle, push the nodes apart, pull the ends of a relationship together.
 *
 * @param {Array<Object>} nodes Nodes
 * @param {Array<Object>} rels Relationships
 * @returns {Map<number, {x: number, y: number}>} Position of every node by id
 */
export const layout = (nodes, rels) => {
    const pos = new Map();
    const n = nodes.length;
    nodes.forEach((node, i) => {
        const angle = (2 * Math.PI * i) / Math.max(n, 1);
        pos.set(node.id, {x: WIDTH / 2 + Math.cos(angle) * WIDTH * 0.3, y: HEIGHT / 2 + Math.sin(angle) * HEIGHT * 0.3});
    });
    const k = Math.sqrt((WIDTH * HEIGHT) / Math.max(n, 1)) * 0.75;
    for (let step = 0; step < 220; step++) {
        const force = new Map(nodes.map((node) => [node.id, {x: 0, y: 0}]));
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const a = pos.get(nodes[i].id);
                const b = pos.get(nodes[j].id);
                let dx = a.x - b.x;
                let dy = a.y - b.y;
                const d = Math.max(Math.hypot(dx, dy), 0.01);
                const push = (k * k) / d;
                dx = (dx / d) * push;
                dy = (dy / d) * push;
                force.get(nodes[i].id).x += dx;
                force.get(nodes[i].id).y += dy;
                force.get(nodes[j].id).x -= dx;
                force.get(nodes[j].id).y -= dy;
            }
        }
        for (const r of rels) {
            const a = pos.get(r.from);
            const b = pos.get(r.to);
            if (a && b && r.from !== r.to) {
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const d = Math.max(Math.hypot(dx, dy), 0.01);
                const pull = (d * d) / k;
                force.get(r.from).x -= (dx / d) * pull;
                force.get(r.from).y -= (dy / d) * pull;
                force.get(r.to).x += (dx / d) * pull;
                force.get(r.to).y += (dy / d) * pull;
            }
        }
        const cool = 1 - step / 240;
        for (const node of nodes) {
            const p = pos.get(node.id);
            const f = force.get(node.id);
            f.x += (WIDTH / 2 - p.x) * 0.05;
            f.y += (HEIGHT / 2 - p.y) * 0.05;
            const len = Math.max(Math.hypot(f.x, f.y), 0.01);
            const move = Math.min(len, 18 * cool + 1);
            p.x = Math.min(WIDTH - RADIUS - 4, Math.max(RADIUS + 4, p.x + (f.x / len) * move));
            p.y = Math.min(HEIGHT - RADIUS - 4, Math.max(RADIUS + 4, p.y + (f.y / len) * move));
        }
    }
    return pos;
};

const arrow = (a, b, curve) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.max(Math.hypot(dx, dy), 0.01);
    const ux = dx / d;
    const uy = dy / d;
    const mx = (a.x + b.x) / 2 - uy * curve;
    const my = (a.y + b.y) / 2 + ux * curve;
    const sx = a.x + ux * RADIUS;
    const sy = a.y + uy * RADIUS;
    const ex = b.x - ux * (RADIUS + 5);
    const ey = b.y - uy * (RADIUS + 5);
    return {path: `M${sx.toFixed(1)},${sy.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
        lx: (sx + 2 * mx + ex) / 4, ly: (sy + 2 * my + ey) / 4};
};

/**
 * Draw the graph into the host.
 *
 * @param {HTMLElement} host Container; its content is replaced
 * @param {{nodes: Array<Object>, rels: Array<Object>}} graph Snapshot of the graph
 * @param {{nodes: Set<number>, rels: Set<number>}} marked What the last result returned
 * @param {string} caption Accessible name of the picture
 * @param {{title: string, marked: string}} [texts] Heading of the text version and the note of a returned element
 */
export const renderGraph = (host, graph, marked, caption, texts = null) => {
    host.textContent = '';
    if (!graph.nodes.length) {
        return;
    }
    const svg = el('svg', {viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'aria-label': caption});
    svg.classList.add('dblab-graph-svg', 'border', 'rounded');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.style.maxHeight = '420px';
    const defs = el('defs');
    const marker = el('marker', {id: 'dblab-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7,
        orient: 'auto-start-reverse'});
    marker.appendChild(el('path', {d: 'M0,0 L10,5 L0,10 z', fill: '#6c757d'}));
    defs.appendChild(marker);
    svg.appendChild(defs);

    const pos = layout(graph.nodes, graph.rels);
    const labelColour = new Map();
    const colourOf = (node) => {
        const label = node.labels[0] ?? '';
        if (!labelColour.has(label)) {
            labelColour.set(label, PALETTE[labelColour.size % PALETTE.length]);
        }
        return labelColour.get(label);
    };
    // Relationships between the same two nodes are drawn with different curves.
    const seen = new Map();
    for (const r of graph.rels) {
        const a = pos.get(r.from);
        const b = pos.get(r.to);
        if (!a || !b) {
            continue;
        }
        const pair = [r.from, r.to].sort().join('-');
        const index = seen.get(pair) ?? 0;
        seen.set(pair, index + 1);
        const hit = marked.rels.has(r.id);
        if (r.from === r.to) {
            svg.appendChild(el('path', {d: `M${a.x - 8},${a.y - RADIUS} c-30,-40 40,-40 16,0`, fill: 'none', stroke: '#6c757d',
                'stroke-width': hit ? 3 : 1.4, 'marker-end': 'url(#dblab-arrow)'}));
            continue;
        }
        const {path, lx, ly} = arrow(a, b, index === 0 ? 0 : (index % 2 ? 1 : -1) * 28 * Math.ceil(index / 2));
        svg.appendChild(el('path', {d: path, fill: 'none', stroke: hit ? '#d9534f' : '#6c757d', 'stroke-width': hit ? 3 : 1.4,
            'marker-end': 'url(#dblab-arrow)'}));
        svg.appendChild(el('text', {x: lx.toFixed(1), y: (ly - 3).toFixed(1), 'text-anchor': 'middle', 'font-size': 10,
            fill: '#495057'}, r.type));
    }
    for (const node of graph.nodes) {
        const p = pos.get(node.id);
        const hit = marked.nodes.has(node.id);
        const g = el('g');
        g.appendChild(el('title', {}, `${node.labels.map((l) => `:${l}`).join('')} ${JSON.stringify(node.props)}`.trim()));
        g.appendChild(el('circle', {cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: RADIUS, fill: colourOf(node),
            stroke: hit ? '#d9534f' : '#fff', 'stroke-width': hit ? 4 : 2}));
        g.appendChild(el('text', {x: p.x.toFixed(1), y: (p.y + RADIUS + 12).toFixed(1), 'text-anchor': 'middle', 'font-size': 11,
            'font-weight': 600, fill: '#212529'}, nodeCaption(node)));
        const label = node.labels[0] ? node.labels[0].slice(0, 3) : '';
        g.appendChild(el('text', {x: p.x.toFixed(1), y: (p.y + 4).toFixed(1), 'text-anchor': 'middle', 'font-size': 10,
            fill: '#fff'}, label));
        svg.appendChild(g);
    }
    host.appendChild(svg);
    if (texts) {
        host.appendChild(describeGraph(graph, marked, texts, svg));
    }
};

/**
 * The graph as text for a screen reader: every node with its labels and properties, every relationship as
 * (from)-[TYPE]->(to). Outside the sight, the picture refers to it.
 *
 * @param {{nodes: Array<Object>, rels: Array<Object>}} graph Snapshot of the graph
 * @param {{nodes: Set<number>, rels: Set<number>}} marked What the last result returned
 * @param {{title: string, marked: string}} texts Heading and the note of a returned element
 * @param {SVGElement} svg The picture, gets aria-describedby
 * @returns {HTMLElement}
 */
const describeGraph = (graph, marked, texts, svg) => {
    const box = document.createElement('div');
    box.className = 'visually-hidden sr-only';
    box.id = `dblab-graph-text-${Math.random().toString(36).slice(2, 8)}`;
    const name = new Map(graph.nodes.map((n) => [n.id, nodeCaption(n)]));
    const heading = document.createElement('p');
    heading.textContent = texts.title;
    const list = document.createElement('ul');
    const add = (text, hit) => {
        const li = document.createElement('li');
        li.textContent = hit ? `${text} (${texts.marked})` : text;
        list.appendChild(li);
    };
    graph.nodes.forEach((n) => add(`${n.labels.map((l) => `:${l}`).join('')} ${JSON.stringify(n.props)}`.trim(),
        marked.nodes.has(n.id)));
    graph.rels.forEach((r) => add(`(${name.get(r.from) ?? r.from})-[:${r.type}]->(${name.get(r.to) ?? r.to})`,
        marked.rels.has(r.id)));
    box.append(heading, list);
    svg.setAttribute('aria-describedby', box.id);
    return box;
};
