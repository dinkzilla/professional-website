// The pad's front sheet, which says what mothersheet.com does: as the "how to play" panel that
// comes on top of a score pad. Light paper and black ink, with a grey for the lines that only
// divide, and one colour: a red, which is only for the links and the stickers, one of which says
// so. Everything on it is drawn: there are no screenshots. Under the modes are four diagrams of one size, two by two, each of one thing
// that is done at the table (see explainer/), and every number in them can be checked by counting.
// (It was chosen from three: the others are in explainer-options.) What it says is kept in
// explainer/copy.json.

import type { Link } from '../types.ts';
import sheet from './explainer/copy.json';
import {
	W,
	H,
	EDGE,
	WIDE,
	PAPER,
	INK,
	SOFT,
	GREY,
	RED,
	DISPLAY,
	sans,
	mono,
	type,
	set,
	fitted,
	round,
	away,
	linked,
	badge,
	cell,
	GRID,
	frame,
	type Box,
	type Context
} from './explainer/ink.ts';
import * as reload from './explainer/reload.ts';
import * as locker from './explainer/locker.ts';
import * as fire from './explainer/fire.ts';
import * as armor from './explainer/armor.ts';

type Icon = 'conditions' | 'skills' | 'leave' | 'custom' | 'cloud';

/** Everything the page says. */
export type Copy = Omit<typeof sheet, 'rest'> & { rest: { icon: Icon; label: string; text: string }[] };
export const COPY = sheet as Copy;

// How far in from the margin the lines that stand on the paper by themselves start: the line under
// the header and the call at the foot.
const INDENT = 56;

// The four diagrams, as they are read: along the top row and then the bottom one.
const DIAGRAMS = [
	[fire.draw, 'fire'],
	[reload.draw, 'reload'],
	[armor.draw, 'armor'],
	[locker.draw, 'locker']
] as const;


// Both stickers are one shape and size: how far a burst reaches across and up from its middle.
const BURST = { rx: 124, ry: 85 };

/**
 * Where a sticker is: its middle, how far its burst reaches across and up from it, how far it is
 * turned, and the baselines of its lines, down from its middle, with the size each is set at most.
 */
type Stuck = { x: number; y: number; rx: number; ry: number; tilt: number; base: number[]; sizes: number[] };

/**
 * A sticker of the kind that is stuck on a page afterwards, over the edges of what is on it: a red
 * burst, wider than it is tall and a little askew, with the white edge it was cut out by and what
 * it says in white, a line to each of `lines`.
 */
function sticker(c: Context, lines: string[], { x, y, rx, ry, tilt, base, sizes }: Stuck) {
	const POINTS = 22;
	const TILT = tilt;
	const VALLEY = 0.92; // how far out it is between two points, of how far out a point is
	const burst = (grow: number) => {
		c.beginPath();
		for (let i = 0; i < POINTS * 2; i++) {
			const a = (i / (POINTS * 2)) * Math.PI * 2;
			const far = i % 2 ? VALLEY : 1;
			c.lineTo(Math.cos(a) * (rx + grow) * far, Math.sin(a) * (ry + grow) * far);
		}
		c.closePath();
	};
	// What it keeps the light off, which is a little down the page from it.
	c.save();
	c.translate(x + 3, y + 5);
	c.rotate(TILT);
	burst(5);
	c.fillStyle = 'rgb(7 7 8 / 0.3)';
	c.fill();
	c.restore();

	c.save();
	c.translate(x, y);
	c.rotate(TILT);
	// The white edge, which is what shows it to be a sticker where it lies on black, and the red.
	burst(0);
	c.strokeStyle = '#ffffff';
	c.lineWidth = 10;
	c.lineJoin = 'round';
	c.setLineDash([]);
	c.stroke();
	c.lineJoin = 'miter';
	c.fillStyle = RED;
	c.fill();
	// Each line at the least size there may be on the page, and the last larger, on baselines this
	// far from the middle. A line has the width of the burst where it lies, less a little: it is
	// said if one is wider.
	const face = (px: number) => sans(px, 800);
	if (lines.length > base.length && import.meta.env.DEV) console.warn(`explainer: a sticker has room for ${base.length} lines`);
	lines.slice(0, base.length).forEach((line, nth) => {
		const most = sizes[nth] ?? 30;
		const far = Math.max(Math.abs(base[nth]), Math.abs(base[nth] - most * 0.72)) / (ry * VALLEY);
		const room = 2 * rx * VALLEY * Math.sqrt(1 - far * far) - 8;
		const size = fitted(c, line.toUpperCase(), face, room, most, 30);
		type(c, face(size), 0, 'center');
		set(c, line.toUpperCase(), 0, base[nth], '#ffffff');
	});
	c.restore();
	c.textAlign = 'left';
}

const icons: Record<Icon, (c: Context, x: number, y: number, s: number) => void> = {
	// A cross, for getting better.
	conditions: (c, x, y, s) => {
		const [far, near] = [s * 0.46, s * 0.17];
		c.beginPath();
		c.moveTo(x - near, y - far);
		c.lineTo(x + near, y - far);
		c.lineTo(x + near, y - near);
		c.lineTo(x + far, y - near);
		c.lineTo(x + far, y + near);
		c.lineTo(x + near, y + near);
		c.lineTo(x + near, y + far);
		c.lineTo(x - near, y + far);
		c.lineTo(x - near, y + near);
		c.lineTo(x - far, y + near);
		c.lineTo(x - far, y - near);
		c.lineTo(x - near, y - near);
		c.closePath();
		c.fillStyle = GREY;
		c.fill();
		c.stroke();
	},
	// One skill leading to two, and one of those to another.
	skills: (c, x, y, s) => {
		const nodes = [
			[-0.36, 0],
			[0, -0.3],
			[0, 0.3],
			[0.36, -0.3]
		].map(([nx, ny]) => [x + nx * s, y + ny * s]);
		c.beginPath();
		for (const [from, to] of [[0, 1], [0, 2], [1, 3]]) {
			c.moveTo(nodes[from][0], nodes[from][1]);
			c.lineTo(nodes[to][0], nodes[to][1]);
		}
		c.stroke();
		nodes.forEach(([nx, ny], at) => {
			c.beginPath();
			c.arc(nx, ny, s * 0.14, 0, Math.PI * 2);
			c.fillStyle = at === 3 ? PAPER : GREY;
			c.fill();
			c.stroke();
		});
	},
	// An anchor: in port.
	leave: (c, x, y, s) => {
		c.beginPath();
		c.arc(x, y - s * 0.36, s * 0.11, 0, Math.PI * 2);
		c.fillStyle = GREY;
		c.fill();
		c.stroke();
		c.beginPath();
		c.moveTo(x, y - s * 0.25);
		c.lineTo(x, y + s * 0.46);
		c.moveTo(x - s * 0.22, y - s * 0.08);
		c.lineTo(x + s * 0.22, y - s * 0.08);
		c.moveTo(x - s * 0.42, y + s * 0.1);
		c.quadraticCurveTo(x - s * 0.36, y + s * 0.46, x, y + s * 0.46);
		c.quadraticCurveTo(x + s * 0.36, y + s * 0.46, x + s * 0.42, y + s * 0.1);
		c.stroke();
	},
	// A slot that is not there yet, and a plus.
	custom: (c, x, y, s) => {
		round(c, x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88, 8);
		c.fillStyle = GREY;
		c.fill();
		c.setLineDash([7, 5]);
		c.stroke();
		c.setLineDash([]);
		c.beginPath();
		c.moveTo(x - s * 0.2, y);
		c.lineTo(x + s * 0.2, y);
		c.moveTo(x, y - s * 0.2);
		c.lineTo(x, y + s * 0.2);
		c.stroke();
	},
	// A cloud: drawn twice, in ink and then smaller in grey, which leaves its outline.
	cloud: (c, x, y, s) => {
		const puffs = [
			[-0.26, 0.1, 0.2],
			[0.02, -0.08, 0.27],
			[0.28, 0.12, 0.18]
		];
		for (const [grown, color] of [[2.5, INK], [-1.5, GREY]] as [number, string][]) {
			c.fillStyle = color;
			for (const [px, py, r] of puffs) {
				c.beginPath();
				c.arc(x + px * s, y + py * s, r * s + grown, 0, Math.PI * 2);
				c.fill();
			}
			c.fillRect(x - s * 0.26, y + s * 0.1, s * 0.54, s * 0.2 + grown);
		}
	}
};

/** `text` in this face, broken into lines no wider than `width`: a word wider than that has a line to itself. */
function broken(c: Context, text: string, font: string, width: number) {
	type(c, font);
	const lines: string[] = [];
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const last = lines.length - 1;
		if (last >= 0 && c.measureText(`${lines[last]} ${word}`).width <= width) lines[last] += ` ${word}`;
		else lines.push(word);
	}
	return lines;
}

/**
 * The page, printed with these words (those in copy.json, unless others are given): its canvas,
 * and where on it the two links are, which are the game's name in the line under the header
 * and the site's address at the foot.
 */
export function printExplainer(copy: Copy = COPY): { canvas: HTMLCanvasElement; links: Link[] } {
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.textBaseline = 'alphabetic';
	const links: Link[] = [];

	c.fillStyle = PAPER;
	c.fillRect(0, 0, W, H);

	// The header: a black plate, as the box is, with the name in the site's own face. The top of
	// the page is left to the pad's glue.
	{
		const [top, tall, pad] = [EDGE, 153, 30];
		c.fillStyle = INK;
		c.fillRect(EDGE, top, WIDE, tall);
		const name = copy.name.toUpperCase();
		const display = (px: number) => `${px}px ${DISPLAY}`;
		const size = fitted(c, name, display, WIDE - 2 * pad, 118, 80);
		type(c, display(size));
		set(c, name, EDGE + pad - size * 0.03, top + 20 + size * 0.84, PAPER);
	}

	// What the thing is, on the paper under the plate. The game's name is a link wherever it comes
	// in the line: red and underlined, as a link is on the sheet.
	{
		const base = 258;
		const at = copy.tagline.indexOf(copy.game.name);
		const parts = at < 0 ? [copy.tagline] : [copy.tagline.slice(0, at), copy.game.name, copy.tagline.slice(at + copy.game.name.length)];
		type(c, sans(34, 500));
		let x = EDGE + INDENT;
		parts.forEach((part, nth) => {
			const wide = set(c, part, x, base, nth === 1 ? RED : INK);
			if (nth === 1) {
				c.fillRect(x, base + 7, wide, 3);
				links.push(linked(copy.game.href, x - 12, base - 46, wide + 24, 70));
			}
			x += wide;
		});
	}

	// The two modes, side by side: each under a black head, which starts with what the mode is
	// known by. Under it are three parts, each starting a line of its own: what it is for, heavier,
	// then what is changed in it, indented under the first and a little smaller, and when it saves,
	// heavier again. A part is broken where the box ends, and the boxes are both as tall as the one that says more. The diagrams start under them.
	let below: number;
	{
		const top = 300;
		const gap = 24;
		const [head, pad] = [56, 20];
		const [first, step, apart, foot] = [52, 43, 8, 22]; // from the head to the first baseline, between lines, between parts, and under the last
		const indent = 32; // how far in what is changed in a mode starts
		const each = (WIDE - gap) / 2;
		// The sticker's middle, and how far its burst reaches across and up from it.
		const stuck = { x: 1008, y: 272, tilt: -0.12, base: [-16, 13, 47], sizes: [30, 30, 38], ...BURST };
		const parts = copy.modes.map((mode) =>
			[
				{ text: mode.lead, weight: 800, ink: INK, in: 0, size: 34 },
				{ text: mode.text, weight: 500, ink: SOFT, in: indent, size: 31 },
				{ text: mode.saves, weight: 700, ink: INK, in: 0, size: 34 }
			].map((part) => ({ ...part, lines: broken(c, part.text, sans(part.size, part.weight), each - 2 * pad - part.in) }))
		);
		const lines = Math.max(...parts.map((said) => said.reduce((sum, part) => sum + part.lines.length, 0)));
		const tall = head + first + (lines - 1) * step + 2 * apart + foot;
		copy.modes.forEach((mode, nth) => {
			const x = EDGE + nth * (each + gap);
			c.fillStyle = INK;
			c.fillRect(x, top, each, head);
			badge(c, x + pad + 16, top + head / 2, 40, nth === 1);
			type(c, sans(34, 800));
			const ends = x + pad + 46 + set(c, mode.name.toUpperCase(), x + pad + 46, top + 40, PAPER);
			// The second head has the sticker on its far end: its name has to stop short of that.
			if (nth === 1 && ends > stuck.x - stuck.rx - 16 && import.meta.env.DEV) console.warn(`explainer: "${mode.name}" runs under the sticker`);

			let y = top + head + first;
			parts[nth].forEach((part) => {
				type(c, sans(part.size, part.weight));
				for (const line of part.lines) {
					set(c, line, x + pad + part.in, y, part.ink);
					y += step;
				}
				y += apart;
			});
			// Ruled round heavier than the diagrams are, as another thing set apart from them.
			const rule = 6;
			c.strokeStyle = INK;
			c.lineWidth = rule;
			c.strokeRect(x + rule / 2, top + rule / 2, each - rule, tall - rule);
		});
		// The one thing to take away, on a sticker over the corner of the mode it is about: half on
		// that box and half on the paper over it, in the end of the head that is left bare.
		sticker(c, copy.sticker, stuck);
		below = top + tall + 24;
	}

	// The four diagrams, each in its frame with its name at the top.
	DIAGRAMS.forEach(([draw, key], nth) => {
		c.save();
		const inside: Box = frame(c, cell(Math.floor(nth / 2), nth % 2, below), copy.diagrams[key].name);
		(draw as (c: Context, inside: Box, said: unknown) => void)(c, inside, copy.diagrams[key]);
		c.restore();
		c.textAlign = 'left';
		c.letterSpacing = '0px';
	});

	// What the red is, on a sticker of its own, the same as the other, with its first word largest:
	// stuck on afterwards on the left, over the gap between the two rows of diagrams, the foot of
	// the one over it and the start of the name of the one under it, and out over the margin. It goes
	// on last, over everything.
	const gap = cell(1, 0, below).y - GRID.gap / 2;
	const clickable = { x: 136, y: gap + 14, tilt: -0.12, base: [-12, 20, 50], sizes: [46, 30, 30], ...BURST };

	// The rest, ruled as a score pad is: a drawing, a name and a line to each, between two black
	// rules and with a grey one under each but the last.
	{
		const top = 1276;
		const row = 50;
		const icon = 40;
		const name = EDGE + icon + 22;
		type(c, sans(34, 800));
		const text = name + Math.max(...copy.rest.map((each) => c.measureText(each.label).width)) + 30;
		c.fillStyle = INK;
		c.fillRect(EDGE, top, WIDE, 3);
		copy.rest.forEach((each, nth) => {
			const y = top + 3 + nth * row;
			c.strokeStyle = INK;
			c.lineWidth = 4;
			c.lineJoin = 'round';
			c.lineCap = 'round';
			c.setLineDash([]);
			// A drawing's line is half outside it, which the margin is not to have.
			icons[each.icon](c, EDGE + icon / 2 + 2, y + 24, icon);
			c.lineJoin = 'miter';
			c.lineCap = 'butt';
			type(c, sans(34, 800));
			set(c, each.label, name, y + 36, INK);
			const size = fitted(c, each.text, (px) => sans(px, 500), W - EDGE - text, 34, 34);
			type(c, sans(size, 500));
			set(c, each.text, text, y + 36, SOFT);
			c.fillStyle = nth < copy.rest.length - 1 ? GREY : INK;
			c.fillRect(EDGE, y + row - 3, WIDE, 3);
		});
	}

	sticker(c, copy.clickable, clickable);

	// Where it is: the address in red, underlined, with the arrow of a link that goes somewhere
	// else. All of it is the link, down to the page's margin, which nothing is under.
	{
		const foot = H - EDGE;
		const base = foot - 16;
		const address = copy.site.name;
		const face = (px: number) => mono(px, 800);
		const mark = 32;
		type(c, sans(34, 600));
		const call = c.measureText(copy.call).width;
		const size = fitted(c, address, face, WIDE - INDENT - call - 36 - mark - 18, 62, 44);
		type(c, face(size));
		const wide = c.measureText(address).width;
		const x = W - EDGE - mark - 18 - wide;
		set(c, address, x, base, RED);
		c.fillRect(x, base + 8, wide, 5);
		// The arrow's corner is a line's half width further out than its path, and is kept in the margin.
		away(c, W - EDGE - mark - 4, base - size * 0.7, mark, RED);
		const over = base - size - 6;
		links.push(linked(copy.site.href, x - 16, over, W - EDGE - (x - 16), foot - over));
		type(c, sans(34, 600));
		set(c, copy.call, EDGE + INDENT, base, INK);
	}

	c.letterSpacing = '0px';
	return { canvas, links };
}
