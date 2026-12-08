// One printing of the pad's front sheet, which says what mothersheet.com does: as the "how to
// play" panel that comes on top of a score pad. Light paper and black ink, with two more inks:
// the box's gold, for what is filled in, and a blue for what can be pressed, which is the rule the
// site itself goes by. Everything on it is drawn: there are no screenshots.

import monoton from '@fontsource/monoton/files/monoton-latin-400-normal.woff2?url';
import { loadManual } from '../../manual.ts';
import type { Link } from '../../types.ts';

type Icon = 'armor' | 'conditions' | 'skills' | 'leave' | 'custom' | 'cloud';

/** Everything the page says. */
const COPY = {
	name: 'Mothersheet',
	// The game is named in this, and where it is named it is a link to the game's own site.
	tagline: 'A character sheet for the Mothership RPG.',
	game: { name: 'Mothership', href: 'https://www.mothershiprpg.com/' },
	headline: ['Literally everything', 'is editable.'],
	// The word of the headline that is gone over in gold.
	stressed: 'everything',
	aside: 'No roll is final.',
	modes: [
		{
			name: 'Play mode',
			lead: 'At the table:',
			text: 'stress, health, conditions, ammo, notes.',
			saves: 'Saves every change.'
		},
		{
			name: 'Edit mode',
			lead: 'Your character:',
			text: 'name, class, stats, saves, skills, item slots.',
			saves: 'Saves when you click save.'
		}
	],
	items: {
		title: 'Items: carry some, store the rest.',
		slots: 'Item slots',
		gun: { name: 'Flare Gun', shots: 2 },
		ammo: { name: 'Ammo', shots: 2 },
		empty: 'Empty slot',
		spend: '−1 shot',
		reload: 'reload',
		store: 'store',
		take: 'take out',
		locker: 'Storage locker',
		stored: { name: 'Custom gun', shots: 0 },
		keeps: ['No limit.', 'Remembers ammo.']
	},
	rest: [
		{ icon: 'armor', label: 'Armor', text: 'Breaks, and can be repaired.' },
		{ icon: 'conditions', label: 'Conditions', text: 'Their healing can be tracked.' },
		{ icon: 'skills', label: 'Skills', text: 'The full skill tree is implemented.' },
		{ icon: 'leave', label: 'Shore leave', text: 'From the beta, because my table liked it.' },
		{ icon: 'custom', label: 'Custom items', text: 'Including custom loadable weapons.' },
		{ icon: 'cloud', label: 'Cloud saves', text: 'Any device, with a Google log-in.' }
	] as { icon: Icon; label: string; text: string }[],
	call: 'Roll a character at',
	site: { name: 'mothersheet.com', href: 'https://mothersheet.com' }
};

const W = 1200;
const H = 1680;
const EDGE = 60; // the margin either side
const WIDE = W - 2 * EDGE;

const PAPER = '#f1efe9';
const INK = '#070708';
const SOFT = '#2a2a2e'; // the ink of what is read second
const GOLD = '#b8a273';
const PALE = '#e2dccb'; // the gold, thinned: paper with something standing on it
const CARD = '#fbfaf6'; // a slot with something in it
const BLUE = '#2340d6'; // whatever can be pressed

// The manual's two faces, by the names loadManual gives them, and the one the site sets its name in.
const SANS = `'Manual Manrope', system-ui, sans-serif`;
const MONO = `'Manual Martian', ui-monospace, monospace`;
const DISPLAY = `Monoton, system-ui, sans-serif`;
const sans = (px: number, weight = 500) => `${weight} ${px}px ${SANS}`;
const mono = (px: number, weight = 700) => `${weight} ${px}px ${MONO}`;

let fetched: Promise<void> | undefined;

/** Fetch the faces the page is set in. Asked again, it waits on the same fetching. */
export async function ready(): Promise<void> {
	fetched ??= Promise.allSettled([
		loadManual(),
		new FontFace('Monoton', `url(${monoton})`).load().then((loaded) => document.fonts.add(loaded))
	]).then(() => undefined);
	return fetched;
}

type Context = CanvasRenderingContext2D;

/** Type in one face, with its letters this far apart. */
function type(c: Context, font: string, tracking = 0, align: CanvasTextAlign = 'left') {
	c.font = font;
	c.letterSpacing = `${tracking}px`;
	c.textAlign = align;
}

/** `text` on the baseline `y`: how wide it came out. */
function set(c: Context, text: string, x: number, y: number, color: string) {
	c.fillStyle = color;
	c.fillText(text, x, y);
	return c.measureText(text).width;
}

/**
 * The size at which `text` is no wider than `width`, and no larger than `most`. Nothing on the
 * page may be set smaller than `least`: it is said if something would have to be.
 */
function fitted(c: Context, text: string, font: (px: number) => string, width: number, most: number, least: number) {
	type(c, font(100));
	const size = Math.min(most, (100 * width) / c.measureText(text).width);
	if (size < least && import.meta.env.DEV) console.warn(`explainer: "${text}" has to be ${size.toFixed(1)}px to fit`);
	return Math.max(least, size);
}

/** The path of a rectangle with its corners rounded. */
function round(c: Context, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.moveTo(x + r, y);
	c.arcTo(x + w, y, x + w, y + h, r);
	c.arcTo(x + w, y + h, x, y + h, r);
	c.arcTo(x, y + h, x, y, r);
	c.arcTo(x, y, x + w, y, r);
	c.closePath();
}

/** An arrow from one point to another, its head at the second. */
function arrow(c: Context, x1: number, y1: number, x2: number, y2: number, color: string, width = 6) {
	const a = Math.atan2(y2 - y1, x2 - x1);
	const [ax, ay] = [Math.cos(a), Math.sin(a)];
	const head = width * 3.4;
	const half = head * 0.6;
	c.strokeStyle = c.fillStyle = color;
	c.lineWidth = width;
	c.lineCap = 'butt';
	c.setLineDash([]);
	c.beginPath();
	c.moveTo(x1, y1);
	c.lineTo(x2 - ax * head * 0.8, y2 - ay * head * 0.8);
	c.stroke();
	c.beginPath();
	c.moveTo(x2, y2);
	c.lineTo(x2 - ax * head - ay * half, y2 - ay * head + ax * half);
	c.lineTo(x2 - ax * head + ay * half, y2 - ay * head - ax * half);
	c.closePath();
	c.fill();
}

/** An arrow pointing up and to the right, as on a link that goes somewhere else: `s` across. */
function away(c: Context, x: number, y: number, s: number, color: string) {
	c.strokeStyle = color;
	c.lineWidth = s * 0.18;
	c.lineCap = 'butt';
	c.lineJoin = 'miter';
	c.setLineDash([]);
	c.beginPath();
	c.moveTo(x, y + s);
	c.lineTo(x + s, y);
	c.moveTo(x + s * 0.28, y);
	c.lineTo(x + s, y);
	c.lineTo(x + s, y + s * 0.72);
	c.stroke();
}

/** The part of the page that is a link to `href`: this rectangle of it, in px. */
function linked(href: string, x: number, y: number, w: number, h: number): Link {
	return { href, u: [x / W, (x + w) / W], v: [1 - (y + h) / H, 1 - y / H] };
}

// The small drawings, each `s` across with its middle at (x, y).

/** A die, showing five. */
function die(c: Context, x: number, y: number, s: number) {
	round(c, x - s / 2, y - s / 2, s, s, s * 0.2);
	c.fillStyle = GOLD;
	c.fill();
	c.strokeStyle = INK;
	c.lineWidth = 4;
	c.stroke();
	c.fillStyle = INK;
	for (const [px, py] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) {
		c.beginPath();
		c.arc(x + px * s * 0.24, y + py * s * 0.24, s * 0.085, 0, Math.PI * 2);
		c.fill();
	}
}

/** What a mode is known by, on a patch of paper: a triangle for play, the site's blue pencil for edit. */
function badge(c: Context, x: number, y: number, s: number, edit: boolean) {
	round(c, x - s / 2, y - s / 2, s, s, 8);
	c.fillStyle = PAPER;
	c.fill();
	if (!edit) {
		c.fillStyle = INK;
		c.beginPath();
		c.moveTo(x - s * 0.2, y - s * 0.27);
		c.lineTo(x + s * 0.3, y);
		c.lineTo(x - s * 0.2, y + s * 0.27);
		c.closePath();
		c.fill();
		return;
	}
	c.save();
	c.translate(x, y);
	c.rotate(Math.PI / 4);
	c.fillStyle = BLUE;
	const [half, top, foot] = [s * 0.11, -s * 0.36, s * 0.2];
	c.fillRect(-half, top, 2 * half, s * 0.1);
	c.fillRect(-half, top + s * 0.14, 2 * half, foot - top - s * 0.14);
	c.beginPath();
	c.moveTo(-half, foot + s * 0.04);
	c.lineTo(half, foot + s * 0.04);
	c.lineTo(0, foot + s * 0.25);
	c.closePath();
	c.fill();
	c.restore();
}

/** A shot going off. */
function burst(c: Context, x: number, y: number, r: number) {
	c.beginPath();
	for (let i = 0; i < 16; i++) {
		const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
		const far = i % 2 ? r * 0.52 : r;
		c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
	}
	c.closePath();
	c.fillStyle = GOLD;
	c.fill();
	c.strokeStyle = INK;
	c.lineWidth = 3.5;
	c.lineJoin = 'miter';
	c.stroke();
}

const icons: Record<Icon, (c: Context, x: number, y: number, s: number) => void> = {
	// The shield the site has for armor, cracked.
	armor: (c, x, y, s) => {
		c.beginPath();
		c.moveTo(x - s * 0.4, y - s * 0.44);
		c.lineTo(x + s * 0.4, y - s * 0.44);
		c.lineTo(x + s * 0.4, y);
		c.quadraticCurveTo(x + s * 0.38, y + s * 0.34, x, y + s * 0.5);
		c.quadraticCurveTo(x - s * 0.38, y + s * 0.34, x - s * 0.4, y);
		c.closePath();
		c.fillStyle = GOLD;
		c.fill();
		c.stroke();
		c.beginPath();
		c.moveTo(x + s * 0.06, y - s * 0.44);
		c.lineTo(x - s * 0.1, y - s * 0.14);
		c.lineTo(x + s * 0.1, y + s * 0.02);
		c.lineTo(x - s * 0.04, y + s * 0.3);
		c.stroke();
	},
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
		c.fillStyle = GOLD;
		c.fill();
		c.stroke();
	},
	// One skill leading to two, and one of those to another.
	skills: (c, x, y, s) => {
		const nodes = [
			[-0.4, 0],
			[0.02, -0.3],
			[0.02, 0.3],
			[0.42, -0.3]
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
			c.fillStyle = at === 3 ? PAPER : GOLD;
			c.fill();
			c.stroke();
		});
	},
	// An anchor: in port.
	leave: (c, x, y, s) => {
		c.beginPath();
		c.arc(x, y - s * 0.36, s * 0.11, 0, Math.PI * 2);
		c.fillStyle = GOLD;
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
		c.fillStyle = GOLD;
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
	// A cloud: drawn twice, in ink and then smaller in gold, which leaves its outline.
	cloud: (c, x, y, s) => {
		const puffs = [
			[-0.26, 0.1, 0.2],
			[0.02, -0.08, 0.27],
			[0.28, 0.12, 0.18]
		];
		for (const [grown, color] of [[2.5, INK], [-1.5, GOLD]] as [number, string][]) {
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

/**
 * The page, printed: its canvas, and where on it the two links are, which are the game's name in
 * the line under the page's own and the site's address at the foot.
 */
export function printExplainer(): { canvas: HTMLCanvasElement; links: Link[] } {
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.textBaseline = 'alphabetic';
	const links: Link[] = [];

	c.fillStyle = PAPER;
	c.fillRect(0, 0, W, H);

	// The header: a black plate, as the box is, with the name in the site's own face and what the
	// thing is under it. The top of the page is left to the pad's glue.
	{
		const [top, tall, pad] = [84, 200, 30];
		c.fillStyle = INK;
		c.fillRect(EDGE, top, WIDE, tall);
		const name = COPY.name.toUpperCase();
		const display = (px: number) => `${px}px ${DISPLAY}`;
		const size = fitted(c, name, display, WIDE - 2 * pad, 118, 80);
		type(c, display(size));
		set(c, name, EDGE + pad - size * 0.03, top + 20 + size * 0.84, PAPER);

		// The game's name is a link wherever it comes in the line: underlined, in the line's own ink.
		const base = top + tall - 25;
		const at = COPY.tagline.indexOf(COPY.game.name);
		const parts = at < 0 ? [COPY.tagline] : [COPY.tagline.slice(0, at), COPY.game.name, COPY.tagline.slice(at + COPY.game.name.length)];
		type(c, sans(34, 500));
		let x = EDGE + pad;
		parts.forEach((part, nth) => {
			const wide = set(c, part, x, base, PAPER);
			if (nth === 1) {
				c.fillRect(x, base + 7, wide, 3);
				links.push(linked(COPY.game.href, x - 12, base - 46, wide + 24, 70));
			}
			x += wide;
		});
	}

	// The headline: the one thing to take away, as large as goes across, with its word gone over in gold.
	let y = 0;
	{
		const face = (px: number) => sans(px, 800);
		const tracking = -0.03;
		type(c, face(100), 100 * tracking);
		const widest = Math.max(...COPY.headline.map((line) => c.measureText(line).width));
		const size = Math.min(104, (100 * WIDE) / widest);
		const leading = size * 1.02;
		const first = 284 + 34 + size * 0.74;
		type(c, face(size), size * tracking);
		COPY.headline.forEach((line, nth) => {
			const base = first + nth * leading;
			const at = line.indexOf(COPY.stressed);
			if (at >= 0) {
				const before = c.measureText(line.slice(0, at)).width;
				const wide = c.measureText(COPY.stressed).width;
				c.fillStyle = GOLD;
				c.fillRect(EDGE + before - 10, base - size * 0.62, wide + 14, size * 0.76);
			}
			set(c, line, EDGE - size * 0.04, base, INK);
		});
		y = first + (COPY.headline.length - 1) * leading;

		// Beside its last line, a die and what follows from it.
		type(c, sans(36, 700), 0, 'right');
		const wide = c.measureText(COPY.aside).width;
		set(c, COPY.aside, W - EDGE, y - 2, INK);
		die(c, W - EDGE - wide - 44, y - 16, 46);
		c.textAlign = 'left';
	}

	// The two modes, side by side: each under a black head, with when it saves along its foot.
	y += 32;
	{
		const gap = 24;
		const [head, foot, pad] = [62, 56, 22];
		const rows = 2; // how many lines there is room for in each
		const each = (WIDE - gap) / 2;
		const tall = head + 16 + rows * 44 + 10 + foot;
		COPY.modes.forEach((mode, nth) => {
			const x = EDGE + nth * (each + gap);
			c.fillStyle = INK;
			c.fillRect(x, y, each, head);
			type(c, sans(36, 800), 1.5);
			set(c, mode.name.toUpperCase(), x + pad, y + 44, PAPER);
			badge(c, x + each - pad - 21, y + head / 2, 42, nth === 1);

			// What it is for, heavier, and then what is changed in it: broken where the box ends.
			type(c, sans(34, 500));
			const space = c.measureText(' ').width;
			const lead = mode.lead.split(' ').length;
			let [wx, row] = [x + pad, 0];
			[...mode.lead.split(' '), ...mode.text.split(' ')].forEach((word, at) => {
				c.font = sans(34, at < lead ? 800 : 500);
				const takes = c.measureText(word).width;
				if (wx > x + pad && wx + takes > x + each - pad) [wx, row] = [x + pad, row + 1];
				set(c, word, wx, y + head + 50 + row * 44, at < lead ? INK : SOFT);
				wx += takes + space;
			});
			if (row >= rows && import.meta.env.DEV) console.warn(`explainer: "${mode.name}" runs to ${row + 1} lines`);

			c.fillStyle = GOLD;
			c.fillRect(x, y + tall - foot, each, foot);
			type(c, sans(32, 700));
			set(c, mode.saves, x + pad, y + tall - foot + 39, INK);
			c.strokeStyle = INK;
			c.lineWidth = 4;
			c.strokeRect(x + 2, y + 2, each - 4, tall - 4);
		});
		y += tall;
	}

	// The item system, as a worked example: what is carried on the left, with a gun and the ammo
	// for it, and the locker on the right. Blue is the shots; black is the items going to and fro.
	y += 34;
	{
		const said = COPY.items;
		type(c, sans(38, 800), -0.6);
		set(c, said.title, EDGE - 1, y + 30, INK);
		y += 52;

		const [head, slot, pad] = [48, 60, 16];
		const reach = 52; // between the gun and its ammo, where the reloading is drawn
		const left = { x: EDGE, w: 410 };
		const right = { x: 780, w: W - EDGE - 780 };
		const tall = head + 12 + slot + reach + slot + 10 + slot + 14;

		/** A black head across the top of a box, with its name in small capitals. */
		const named = (text: string, x: number, w: number, centred = false) => {
			c.fillStyle = INK;
			c.fillRect(x, y, w, head);
			type(c, mono(30, 700), 3, centred ? 'center' : 'left');
			set(c, text.toUpperCase(), centred ? x + w / 2 + 1.5 : x + pad + 4, y + 35, PAPER);
			c.textAlign = 'left';
		};

		/** A count of shots, in the ink of what is pressed. */
		const count = (n: number, x: number, at: number) => {
			c.fillStyle = BLUE;
			c.beginPath();
			c.arc(x, at, 23, 0, Math.PI * 2);
			c.fill();
			type(c, mono(30, 800), 0, 'center');
			set(c, String(n), x, at + 11, CARD);
			c.textAlign = 'left';
		};

		/** A slot, its top at `at`: with a thing in it, and how many shots that has, or empty. */
		const pill = (x: number, at: number, w: number, name: string, shots?: number) => {
			round(c, x, at, w, slot, slot / 2);
			c.fillStyle = shots === undefined ? PAPER : CARD;
			c.fill();
			c.strokeStyle = INK;
			c.lineWidth = 4;
			c.setLineDash(shots === undefined ? [12, 9] : []);
			c.stroke();
			c.setLineDash([]);
			type(c, sans(34, shots === undefined ? 500 : 700));
			set(c, name, x + 26, at + 42, shots === undefined ? SOFT : INK);
			if (shots !== undefined) count(shots, x + w - 31, at + slot / 2);
		};

		// What is carried.
		c.fillStyle = PALE;
		c.fillRect(left.x, y, left.w, tall);
		named(said.slots, left.x, left.w);
		c.strokeStyle = INK;
		c.lineWidth = 4;
		c.strokeRect(left.x + 2, y + 2, left.w - 4, tall - 4);
		const [px, pw] = [left.x + pad, left.w - 2 * pad];
		const gun = y + head + 12;
		const ammo = gun + slot + reach;
		const empty = ammo + slot + 10;
		pill(px, gun, pw, said.gun.name, said.gun.shots);
		pill(px, ammo, pw, said.ammo.name, said.ammo.shots);
		pill(px, empty, pw, said.empty);

		// Reloading: out of the ammo, up into the gun.
		const shots = px + pw - 31;
		arrow(c, shots, ammo - 3, shots, gun + slot + 3, BLUE, 7);
		type(c, sans(32, 700), 0, 'right');
		set(c, said.reload, shots - 24, gun + slot + reach / 2 + 11, BLUE);
		c.textAlign = 'left';

		// A shot spent: out of the gun, and gone.
		const out = left.x + left.w + 10;
		arrow(c, out, gun + slot / 2, out + 58, gun + slot / 2, BLUE, 7);
		burst(c, out + 88, gun + slot / 2, 24);
		type(c, sans(32, 700));
		set(c, said.spend, out + 122, gun + slot / 2 + 11, BLUE);

		// To the locker and back: an arrow each way, with what it is in the middle of it.
		const way = (text: string, at: number, back: boolean) => {
			const [from, to] = [out, right.x - 10];
			type(c, sans(32, 700), 0, 'center');
			const mid = (from + to) / 2;
			const half = c.measureText(text).width / 2 + 14;
			set(c, text, mid, at + 11, INK);
			c.textAlign = 'left';
			c.fillStyle = INK;
			if (back) {
				c.fillRect(mid + half, at - 3, to - mid - half, 6);
				arrow(c, mid - half, at, from, at, INK);
			} else {
				c.fillRect(from, at - 3, mid - half - from, 6);
				arrow(c, mid + half, at, to, at, INK);
			}
		};
		way(said.store, ammo + slot / 2, false);
		way(said.take, empty + slot / 2, true);

		// The locker: a door with vents in it, one thing stored, and what is to be known of it.
		c.fillStyle = PALE;
		c.fillRect(right.x, y, right.w, tall);
		named(said.locker, right.x, right.w, true);
		c.strokeStyle = INK;
		c.lineWidth = 4;
		c.strokeRect(right.x + 2, y + 2, right.w - 4, tall - 4);
		c.fillStyle = INK;
		for (let i = 0; i < 3; i++) c.fillRect(right.x + right.w / 2 - 46, y + head + 28 + i * 10, 92, 4);
		pill(right.x + pad, y + head + 72, right.w - 2 * pad, said.stored.name, said.stored.shots);
		type(c, sans(32, 600), 0, 'center');
		said.keeps.forEach((line, nth) => set(c, line, right.x + right.w / 2, y + head + 72 + slot + 50 + nth * 42, INK));
		c.textAlign = 'left';
		y += tall;
	}

	// The rest, ruled as a score pad is: a drawing, a name and a line to each.
	y += 22;
	{
		const row = 58;
		const icon = 42;
		const name = EDGE + icon + 26;
		type(c, sans(34, 800));
		const text = name + Math.max(...COPY.rest.map((each) => c.measureText(each.label).width)) + 30;
		c.fillStyle = INK;
		c.fillRect(EDGE, y, WIDE, 5);
		y += 5;
		COPY.rest.forEach((each, nth) => {
			c.strokeStyle = INK;
			c.lineWidth = 4;
			c.lineJoin = 'round';
			c.lineCap = 'round';
			c.setLineDash([]);
			icons[each.icon](c, EDGE + 6 + icon / 2, y + row / 2 - 1, icon);
			c.lineJoin = 'miter';
			c.lineCap = 'butt';
			type(c, sans(34, 800));
			set(c, each.label, name, y + 40, INK);
			const size = fitted(c, each.text, (px) => sans(px, 500), W - EDGE - text, 34, 34);
			type(c, sans(size, 500));
			set(c, each.text, text, y + 40, SOFT);
			y += row;
			c.fillStyle = INK;
			if (nth < COPY.rest.length - 1) c.fillRect(EDGE, y - 3, WIDE, 3);
		});
		c.fillStyle = INK;
		c.fillRect(EDGE, y - 3, WIDE, 5);
		y += 2;
	}

	// Where it is: the address in blue, underlined, with the arrow of a link that goes somewhere
	// else. All of it is the link.
	{
		const base = H - EDGE - 12;
		const address = COPY.site.name;
		const face = (px: number) => mono(px, 800);
		const mark = 32;
		type(c, sans(34, 600));
		const call = c.measureText(COPY.call).width;
		const size = fitted(c, address, face, WIDE - call - 36 - mark - 18, 54, 44);
		type(c, face(size));
		const wide = c.measureText(address).width;
		const x = W - EDGE - mark - 18 - wide;
		set(c, address, x, base, BLUE);
		c.fillRect(x, base + 10, wide, 6);
		away(c, W - EDGE - mark - 2, base - size * 0.7, mark, BLUE);
		links.push(linked(COPY.site.href, x - 16, base - size - 6, W - EDGE - x + 28, size + 34));
		type(c, sans(34, 600));
		set(c, COPY.call, EDGE, base, INK);
	}

	c.letterSpacing = '0px';
	return { canvas, links };
}
