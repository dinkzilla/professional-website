// The front sheet of the pad in the game's box, as a poster: what mothersheet.com is, on one page.
// One statement has the top third of it, the drawing of how the locker and ammo work has the
// middle, and the rest is a table of short points over the site's address. It is printed black,
// as the box is, in the box's gold and off-white, with one colour besides: the blue of a selection,
// which is on what is being edited in the headline, on the shots in the drawing, and on the link.

import monoton from '@fontsource/monoton/files/monoton-latin-400-normal.woff2?url';
import { loadManual } from '../../manual.ts';
import type { Link } from '../../types.ts';

/** Something that is carried or stored, and how many shots it has, if it has any. */
interface Thing {
	name: string;
	shots?: number;
}

/** Everything the page says. */
const COPY = {
	name: 'Mothersheet',
	// The word in brackets is a link to the game's own site.
	tagline: 'A character sheet for the [Mothership] RPG.',
	game: 'https://www.mothershiprpg.com/',
	headline: { over: 'Literally', framed: 'everything', last: 'is editable' },
	modes: [
		{ label: 'Play mode', text: 'For the table: stress, health, conditions, ammo, notes.' },
		{ label: 'Edit mode', text: 'For the character: name, class, stats, saves, skills, item slots.' }
	],
	items: {
		label: 'Items',
		title: 'Carry some. Store the rest.',
		locker: {
			label: 'Locker',
			held: [{ name: 'Scalpel' }, { name: 'Custom gun', shots: 0 }] as Thing[],
			notes: ['No limit.', 'Ammo kept.']
		},
		slots: {
			label: 'Item slots',
			weapon: { name: 'Flare gun', shots: 2 } as Thing,
			ammo: { name: 'Ammo', shots: 2 } as Thing,
			empty: 'Empty'
		},
		store: 'Store',
		carry: 'Carry',
		spend: 'Spend a shot',
		reload: 'Reload'
	},
	points: [
		{ label: 'Armor', text: 'Breaks. Stays broken until you repair it.' },
		{ label: 'Conditions', text: 'Track their healing.' },
		{ label: 'Skills', text: 'The full skill tree.' },
		{ label: 'Shore leave', text: 'From the beta, because my table liked it.' },
		{ label: 'Custom items', text: 'Make your own, even loadable weapons.' },
		{ label: 'Cloud saves', text: 'On any device, with a Google log-in.' }
	],
	site: { name: 'mothersheet.com', href: 'https://mothersheet.com' }
};

const W = 1200;
const H = 1680;
const EDGE = 60; // the margin either side
const WIDE = W - 2 * EDGE;
const HEAD = 112; // the baseline of the first line, under the pad's glue band
const FOOT = H - 54; // the baseline of the last

const BLACK = '#070708';
const GOLD = '#b8a273';
const WHITE = '#f1efe9';
const BLUE = '#4ea1ff'; // the one colour
const DIM = '#5d5340'; // gold, where it only rules one thing off from another
const PANEL = '#111113'; // black with something drawn on it

// The faces the manual loads (see loadManual in manual.ts), and the one the site sets its name in.
const SANS = `'Manual Manrope', system-ui, sans-serif`;
const MONO = `'Manual Martian', ui-monospace, monospace`;
const DISPLAY = `Monoton, system-ui, sans-serif`;
const sans = (px: number, weight = 500) => `${weight} ${px}px ${SANS}`;
const mono = (px: number, weight = 700) => `${weight} ${px}px ${MONO}`;
const display = (px: number) => `${px}px ${DISPLAY}`;

let fetched: Promise<unknown> | undefined;

/** Fetch the faces the page is printed in. Whatever cannot be had is done without. */
export async function ready(): Promise<void> {
	fetched ??= Promise.allSettled([
		loadManual(),
		new FontFace('Monoton', `url(${monoton})`).load().then((loaded) => document.fonts.add(loaded))
	]);
	await fetched;
}

type Context = CanvasRenderingContext2D;

/** Type in one face, with its letters this far apart. */
function type(c: Context, font: string, tracking = 0, align: CanvasTextAlign = 'left') {
	c.font = font;
	c.letterSpacing = `${tracking}px`;
	c.textAlign = align;
}

/** How wide `text` is in the type that is set, without the space after its last letter. */
function wide(c: Context, text: string) {
	return c.measureText(text).width - parseFloat(c.letterSpacing);
}

/** How tall the capitals are in the type that is set. */
function capitals(c: Context) {
	return c.measureText('H').actualBoundingBoxAscent;
}

/**
 * The size at which `text` is no wider than `width`, and no larger than `most`: its letters `em`
 * of that size apart.
 */
function fitted(c: Context, text: string, font: (px: number) => string, width: number, most: number, em = 0) {
	type(c, font(100), em * 100);
	return Math.min(most, (100 * width) / wide(c, text));
}

/** `text` broken into lines no wider than `width`, in the type that is set. */
function broken(c: Context, text: string, width: number) {
	const rows: string[] = [];
	let row = '';
	for (const word of text.split(' ')) {
		const longer = row ? `${row} ${word}` : word;
		if (row && c.measureText(longer).width > width) {
			rows.push(row);
			row = word;
		} else row = longer;
	}
	return [...rows, row];
}

/** A rectangle with its corners rounded by `r`: the path of it. */
function rounded(c: Context, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.moveTo(x + r, y);
	c.arcTo(x + w, y, x + w, y + h, r);
	c.arcTo(x + w, y + h, x, y + h, r);
	c.arcTo(x, y + h, x, y, r);
	c.arcTo(x, y, x + w, y, r);
	c.closePath();
}

/** An arrow from one point to another, its head at the second. */
function arrow(c: Context, x1: number, y1: number, x2: number, y2: number, color: string, thick = 7, head = 22) {
	const along = Math.atan2(y2 - y1, x2 - x1);
	const [dx, dy] = [Math.cos(along), Math.sin(along)];
	c.strokeStyle = color;
	c.lineWidth = thick;
	c.lineCap = 'butt';
	c.setLineDash([]);
	c.beginPath();
	c.moveTo(x1, y1);
	c.lineTo(x2 - dx * head * 0.8, y2 - dy * head * 0.8);
	c.stroke();
	c.fillStyle = color;
	c.beginPath();
	c.moveTo(x2, y2);
	c.lineTo(x2 - dx * head - dy * head * 0.62, y2 - dy * head + dx * head * 0.62);
	c.lineTo(x2 - dx * head + dy * head * 0.62, y2 - dy * head - dx * head * 0.62);
	c.closePath();
	c.fill();
}

/** An arrow pointing up and to the right, as on a link that goes somewhere else: `s` across. */
function away(c: Context, x: number, y: number, s: number, color: string) {
	c.strokeStyle = color;
	c.lineWidth = s * 0.17;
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

/** A bolt of lightning, as the site marks a shot with: `h` tall, its top left corner here. */
function bolt(c: Context, x: number, y: number, h: number, color: string) {
	const shape = [
		[0.5, 0],
		[0.08, 0.57],
		[0.42, 0.57],
		[0.28, 1],
		[0.92, 0.39],
		[0.56, 0.39],
		[0.8, 0]
	];
	c.fillStyle = color;
	c.beginPath();
	shape.forEach(([px, py], at) => c[at ? 'lineTo' : 'moveTo'](x + px * h * 0.72, y + py * h));
	c.closePath();
	c.fill();
}

/** The part of the page that is a link to `href`: this rectangle of it, in px. */
function linked(href: string, x: number, y: number, w: number, h: number): Link {
	return { href, u: [x / W, (x + w) / W], v: [1 - (y + h) / H, 1 - y / H] };
}

const SLOT = 56; // how tall an item is, in its slot

/**
 * An item as the site shows one, a white lozenge with its name on it, and at its end the count of
 * its shots if it has any. Where the middle of that count is, across the page.
 */
function item(c: Context, thing: Thing, x: number, y: number, w: number) {
	rounded(c, x, y, w, SLOT, SLOT / 2);
	c.fillStyle = WHITE;
	c.fill();
	type(c, sans(32, 700));
	c.fillStyle = BLACK;
	c.fillText(thing.name, x + 22, y + SLOT / 2 + 11);
	const named = x + 22 + c.measureText(thing.name).width;
	const r = SLOT / 2 - 6;
	const cx = x + w - SLOT / 2;
	if (thing.shots === undefined) return cx;
	c.fillStyle = BLUE;
	c.beginPath();
	c.arc(cx, y + SLOT / 2, r, 0, Math.PI * 2);
	c.fill();
	type(c, mono(30, 800), 0, 'center');
	c.fillStyle = BLACK;
	c.fillText(String(thing.shots), cx, y + SLOT / 2 + 11);
	c.textAlign = 'left';
	// The bolt goes beside the count wherever the name leaves it room.
	if (cx - r - 34 > named + 8) bolt(c, cx - r - 32, y + SLOT / 2 - 16, 32, BLACK);
	return cx;
}

/** The page, printed, and where on it the links are. */
export function printExplainer(): { canvas: HTMLCanvasElement; links: Link[] } {
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.textBaseline = 'alphabetic';
	const links: Link[] = [];
	c.fillStyle = BLACK;
	c.fillRect(0, 0, W, H);

	// What it is, along the top: its name, and what that is a sheet for. The game's name is a link
	// to the game, and is only underlined.
	type(c, mono(32, 800), 6);
	c.fillStyle = GOLD;
	c.fillText(COPY.name.toUpperCase(), EDGE, HEAD);
	const [before, game, after] = COPY.tagline.split(/[[\]]/);
	type(c, sans(34, 500));
	const parts = [before, game, after].map((part) => c.measureText(part).width);
	let x = W - EDGE - parts[0] - parts[1] - parts[2];
	c.fillStyle = WHITE;
	c.fillText(before, x, HEAD);
	x += parts[0];
	c.fillText(game, x, HEAD);
	c.fillRect(x, HEAD + 7, parts[1], 4);
	links.push(linked(COPY.game, x - 12, HEAD - 46, parts[1] + 24, 72));
	c.fillText(after, x + parts[1], HEAD);
	c.fillStyle = GOLD;
	c.fillRect(EDGE, HEAD + 26, WIDE, 4);

	// The statement. Its first word is spelled out across the page; the second is as wide as the
	// page, in the frame of something picked out to be changed; and the last has the cursor after it.
	let y = HEAD + 30 + 32;
	const heavy = (px: number) => sans(px, 800);
	const over = COPY.headline.over.toUpperCase();
	type(c, heavy(82));
	const spread = (WIDE - c.measureText(over).width) / (over.length - 1);
	const tall = capitals(c);
	c.letterSpacing = `${spread}px`;
	c.fillStyle = GOLD;
	c.fillText(over, EDGE, y + tall);
	y += tall + 28;

	const framed = COPY.headline.framed.toUpperCase();
	const last = COPY.headline.last.toUpperCase();
	const INSET = { x: 30, y: 22 };
	const TIGHT = -0.022;
	const size = fitted(c, framed, heavy, WIDE - 2 * INSET.x, 230, TIGHT);
	type(c, heavy(size), size * TIGHT);
	const caps = capitals(c);
	const frame = { x: EDGE, y, w: WIDE, h: caps + 2 * INSET.y };
	c.fillStyle = WHITE;
	c.fillText(framed, EDGE + (WIDE - wide(c, framed)) / 2, frame.y + INSET.y + caps);
	c.strokeStyle = BLUE;
	c.lineWidth = 5;
	c.strokeRect(frame.x + 2.5, frame.y + 2.5, frame.w - 5, frame.h - 5);
	// The handles it would be pulled about by: at its corners and the middles of its sides.
	for (const u of [0, 0.5, 1]) {
		for (const v of [0, 0.5, 1]) {
			if (u === 0.5 && v === 0.5) continue;
			const [hx, hy] = [frame.x + 2.5 + u * (frame.w - 5), frame.y + 2.5 + v * (frame.h - 5)];
			c.fillStyle = WHITE;
			c.fillRect(hx - 10, hy - 10, 20, 20);
			c.strokeRect(hx - 10, hy - 10, 20, 20);
		}
	}
	y += frame.h + 30;

	const lastSize = Math.min(size, fitted(c, last, heavy, WIDE - 46, 230, TIGHT));
	type(c, heavy(lastSize), lastSize * TIGHT);
	const lastCaps = capitals(c);
	c.fillStyle = WHITE;
	c.fillText(last, EDGE - lastSize * 0.05, y + lastCaps);
	c.fillStyle = BLUE;
	c.fillRect(EDGE - lastSize * 0.05 + wide(c, last) + 18, y - 12, 20, lastCaps + 24);
	y += lastCaps;
	c.letterSpacing = '0px';

	// The site's address along the foot, in the face the site sets its name in, and in the colour:
	// a link, all of it.
	const address = COPY.site.name.toUpperCase();
	const AWAY = 44;
	const lettering = fitted(c, address, display, WIDE - AWAY - 30, 130);
	type(c, display(lettering));
	const stands = capitals(c);
	c.fillStyle = BLUE;
	c.fillText(address, EDGE - lettering * 0.03, FOOT);
	away(c, W - EDGE - AWAY - 2, FOOT - stands + 4, AWAY, BLUE);
	links.push(linked(COPY.site.href, EDGE - 10, FOOT - stands - 16, WIDE + 20, stands + 32));

	// Between the statement and the address, three things: the modes, the drawing and the points.
	// What room is over is shared out between them, the most of it under the statement.
	const MODES = 148;
	const DRAWING = 388;
	const ROW = 48;
	const POINTS = ROW * COPY.points.length + 3;
	const room = FOOT - stands - y - MODES - DRAWING - POINTS;
	const gaps = [0.34, 0.22, 0.22, 0.22].map((share) => share * room);
	if (room < 110 && import.meta.env.DEV) console.warn(`the explainer is crowded: ${Math.round(room)}px to spare`);

	// The two modes, side by side: the name of each on a tab, and what it is for under that.
	y += gaps[0];
	const between = 56;
	const each = (WIDE - between) / 2;
	COPY.modes.forEach((mode, at) => {
		const left = EDGE + at * (each + between);
		const label = mode.label.toUpperCase();
		type(c, mono(30, 800), 3);
		const tab = wide(c, label) + 40;
		if (at) {
			c.strokeStyle = GOLD;
			c.lineWidth = 4;
			c.strokeRect(left + 2, y + 2, tab - 4, 44);
		} else {
			c.fillStyle = GOLD;
			c.fillRect(left, y, tab, 48);
		}
		c.fillStyle = at ? GOLD : BLACK;
		c.fillText(label, left + 20, y + 35);
		type(c, sans(34, 500));
		c.fillStyle = WHITE;
		broken(c, mode.text, each).forEach((row, nth) => c.fillText(row, left, y + 98 + nth * 46));
	});
	y += MODES + gaps[1];

	// The drawing: the locker on the left and the item slots on the right, with what goes between
	// them in gold and what happens to shots in the colour.
	const { items } = COPY;
	type(c, mono(30, 800), 3);
	c.fillStyle = GOLD;
	c.fillText(items.label.toUpperCase(), EDGE, y + 36);
	const titled = EDGE + wide(c, items.label.toUpperCase()) + 28;
	type(c, sans(44, 800), -0.6);
	c.fillStyle = WHITE;
	c.fillText(items.title, titled, y + 36);
	c.letterSpacing = '0px';

	const top = y + 60;
	const tallBox = DRAWING - 60;
	const PAD = 22;
	const locker = { x: EDGE, w: 346 };
	const slots = { x: EDGE + 472, w: WIDE - 472 };
	/** A box with its name in it over a dashed rule, as the site draws its locker. */
	const box = (at: { x: number; w: number }, label: string) => {
		rounded(c, at.x + 2, top + 2, at.w - 4, tallBox - 4, 20);
		c.fillStyle = PANEL;
		c.fill();
		c.strokeStyle = GOLD;
		c.lineWidth = 4;
		c.setLineDash([]);
		c.stroke();
		type(c, mono(30, 800), 3);
		c.fillStyle = GOLD;
		c.fillText(label.toUpperCase(), at.x + PAD, top + 40);
		c.setLineDash([16, 10]);
		c.beginPath();
		c.moveTo(at.x + PAD, top + 56);
		c.lineTo(at.x + at.w - PAD, top + 56);
		c.stroke();
		c.setLineDash([]);
	};
	const rows = [top + 72, top + 72 + SLOT + 52, top + 72 + 2 * SLOT + 68];

	box(locker, items.locker.label);
	items.locker.held.forEach((thing, at) =>
		item(c, thing, locker.x + PAD, top + 72 + at * (SLOT + 16), locker.w - 2 * PAD)
	);
	type(c, sans(34, 500));
	c.fillStyle = WHITE;
	items.locker.notes.forEach((note, at) => c.fillText(note, locker.x + PAD + 4, top + 250 + at * 44));

	box(slots, items.slots.label);
	type(c, sans(34, 700));
	const spending = c.measureText(items.spend).width;
	// The slots are in two columns, as on the site. The weapon and its ammo are in the first, and
	// what is said of the weapon is beside it, in the second.
	const BESIDE = 16;
	const lozenge = (slots.w - 2 * PAD - BESIDE) / 2;
	const REACH = lozenge + BESIDE - 20 - spending; // how long the arrow is from the weapon to that
	const sx = slots.x + PAD;
	const count = item(c, items.slots.weapon, sx, rows[0], lozenge);
	item(c, items.slots.ammo, sx, rows[1], lozenge);
	// The slots with nothing in them: a dashed outline each.
	for (const left of [sx, sx + lozenge + BESIDE]) {
		rounded(c, left + 2, rows[2] + 2, lozenge - 4, SLOT - 4, SLOT / 2 - 2);
		c.strokeStyle = GOLD;
		c.lineWidth = 4;
		c.setLineDash([14, 10]);
		c.stroke();
		c.setLineDash([]);
		type(c, sans(32, 700), 0, 'center');
		c.fillStyle = GOLD;
		c.fillText(items.slots.empty, left + lozenge / 2, rows[2] + SLOT / 2 + 11);
		c.textAlign = 'left';
	}

	// A shot spent leaves the weapon; a reload comes up to it out of the ammo under it.
	arrow(c, sx + lozenge + 8, rows[0] + SLOT / 2, sx + lozenge + 8 + REACH, rows[0] + SLOT / 2, BLUE);
	arrow(c, count, rows[1] - 4, count, rows[0] + SLOT + 4, BLUE);
	type(c, sans(34, 700));
	c.fillStyle = WHITE;
	c.fillText(items.spend, sx + lozenge + REACH + 20, rows[0] + SLOT / 2 + 12);
	c.fillText(items.reload, count + 30, (rows[0] + SLOT + rows[1]) / 2 + 12);

	// What is carried can be stored, and what is stored carried: an arrow each way between the two.
	const ways: [string, number, 1 | -1][] = [
		[items.store, rows[0] + SLOT / 2 + 14, -1],
		[items.carry, rows[2] + SLOT / 2 + 14, 1]
	];
	const from = locker.x + locker.w + 10;
	const to = slots.x - 10;
	for (const [label, at, way] of ways) {
		arrow(c, way > 0 ? from : to, at, way > 0 ? to : from, at, GOLD);
		type(c, mono(30, 800), 1, 'center');
		c.fillStyle = GOLD;
		c.fillText(label.toUpperCase(), (from + to) / 2 + 0.5, at - 18);
		c.textAlign = 'left';
	}
	c.letterSpacing = '0px';
	y += DRAWING + gaps[2];

	// The points: a line to each, its name in the margin, with a rule over it and one under the last.
	type(c, mono(30, 800), 3);
	const margin = Math.max(...COPY.points.map((point) => wide(c, point.label.toUpperCase()))) + 34;
	COPY.points.forEach((point, at) => {
		const line = y + at * ROW;
		c.fillStyle = DIM;
		c.fillRect(EDGE, line, WIDE, 3);
		type(c, mono(30, 800), 3);
		c.fillStyle = GOLD;
		c.fillText(point.label.toUpperCase(), EDGE, line + 35);
		type(c, sans(34, 500));
		c.fillStyle = WHITE;
		c.fillText(point.text, EDGE + margin, line + 36);
	});
	c.fillStyle = DIM;
	c.fillRect(EDGE, y + POINTS - 3, WIDE, 3);
	c.letterSpacing = '0px';

	return { canvas, links };
}
