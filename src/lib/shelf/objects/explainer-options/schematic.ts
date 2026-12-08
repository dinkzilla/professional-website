// The front sheet of the pad in the game's box, as an equipment card: what mothersheet.com does,
// drawn as one schematic. The sheet's two modes are a switch, what it does with items is a diagram
// of the slots, the locker and what goes between them, and the rest are numbered callouts. It is
// printed black, as the box is, in the box's gold and off-white; the colours besides key the
// diagram (ammo, what is stored, what is broken), and one more is kept for the link to the site.

import monoton from '@fontsource/monoton/files/monoton-latin-400-normal.woff2?url';
import { loadManual } from '../../manual.ts';
import type { Link } from '../../types.ts';

/** Everything the page says. Labels are printed in capitals, whatever their case is here. */
const COPY = {
	title: 'Mothersheet',
	/** The game's name is a link wherever it is in this. */
	tagline: 'A character sheet for the Mothership RPG.',
	game: { name: 'Mothership', href: 'https://www.mothershiprpg.com/' },
	headline: ['Literally everything', 'is editable.'],
	modes: {
		label: 'Two modes',
		play: { name: 'Play', text: 'For the table: what changes in a session.' },
		edit: { name: 'Edit', text: 'For the character itself: everything else.' }
	},
	items: {
		label: 'Items',
		text: 'Carry some. Store the rest.',
		slots: 'Item slots',
		ammo: 'Ammo',
		reload: 'Reload',
		weapon: 'Weapon',
		armor: 'Armor',
		breaks: 'Breaks',
		repair: 'Repair',
		store: 'Store',
		take: 'Take',
		locker: 'Locker',
		lockerText: 'No limit. Remembers state, quantity and ammo.'
	},
	/** The callouts under the diagram, two to a row. */
	also: [
		{ label: 'Custom items', text: 'Your own armor, consumables and loadable weapons.' },
		{ label: 'Shore leave', text: 'The beta’s system, because my table liked it.' },
		{ label: 'Conditions', text: 'Track them as they heal.' },
		{ label: 'Skill tree', text: 'The full tree, implemented.' }
	],
	cloud: ['Saved to the cloud.', 'Any device with a Google log-in.'],
	site: { name: 'mothersheet.com', href: 'https://mothersheet.com' }
};

const W = 1200;
const H = 1680;
const EDGE = 50; // the margin either side, and at the foot
const WIDE = W - 2 * EDGE;

const SANS = `'Manual Manrope', system-ui, sans-serif`;
const MONO = `'Manual Martian', ui-monospace, monospace`;
const DISPLAY = `Monoton, system-ui, sans-serif`;
const sans = (px: number, weight = 500) => `${weight} ${px}px ${SANS}`;
const mono = (px: number, weight = 600) => `${weight} ${px}px ${MONO}`;

const BODY = 34; // what is said, in the sans
const PITCH = 44; // and from one line of it to the next
const LABEL = 32; // what a thing is called, in the mono
const CAP = 0.8; // how tall the mono's capitals are, as a share of its size

const BLACK = '#070708';
const GOLD = '#b8a273';
const WHITE = '#f1efe9';
const DIM = '#6f6449'; // the gold, further off: rules, and what is not there yet
const PANEL = '#161618'; // the ground of a slot
const LINE = '#96938b'; // and its outline
// The key to the diagram.
const AMMO = '#ff9d2e';
const STORED = '#6fdc8c';
const BROKEN = '#ff5648';
// The one colour that is nothing but a link.
const LINKED = '#62a9ff';

type Context = CanvasRenderingContext2D;

let loading: Promise<void> | undefined;

/** Fetch what the page is printed with: the manual's two faces, and the game's own. */
export function ready(): Promise<void> {
	loading ??= (async () => {
		const face = new FontFace('Monoton', `url(${monoton})`);
		await Promise.allSettled([loadManual(), face.load().then((loaded) => document.fonts.add(loaded))]);
	})();
	return loading;
}

/** `text` here, and how wide it came out. */
function say(c: Context, text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
	c.font = font;
	c.textAlign = align;
	c.fillStyle = color;
	c.fillText(text, x, y);
	return c.measureText(text).width;
}

/** `text` in lines no wider than `width`, in the face that is set. */
function wrap(c: Context, text: string, width: number) {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(' ')) {
		const longer = line ? `${line} ${word}` : word;
		if (line && c.measureText(longer).width > width) {
			lines.push(line);
			line = word;
		} else line = longer;
	}
	if (line) lines.push(line);
	return lines;
}

/** `text` in the sans, in lines down from `y`, no wider than `width`. */
function tell(c: Context, text: string, x: number, y: number, width: number, align: CanvasTextAlign = 'left') {
	c.font = sans(BODY);
	wrap(c, text, width).forEach((line, i) => say(c, line, x, y + i * PITCH, sans(BODY), WHITE, align));
}

/** The outline of a rectangle with its corners rounded. */
function round(c: Context, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.moveTo(x + r, y);
	c.arcTo(x + w, y, x + w, y + h, r);
	c.arcTo(x + w, y + h, x, y + h, r);
	c.arcTo(x, y + h, x, y, r);
	c.arcTo(x, y, x + w, y, r);
	c.closePath();
}

function frame(c: Context, x: number, y: number, w: number, h: number, color: string, thick: number, fill?: string) {
	round(c, x, y, w, h, 10);
	if (fill) {
		c.fillStyle = fill;
		c.fill();
	}
	c.strokeStyle = color;
	c.lineWidth = thick;
	c.setLineDash([]);
	c.stroke();
}

/** What a frame is, printed across its top edge, which is broken for it. */
function tab(c: Context, text: string, x: number, y: number, color: string) {
	c.font = mono(LABEL);
	const w = c.measureText(text.toUpperCase()).width;
	c.fillStyle = BLACK;
	c.fillRect(x - 12, y - 8, w + 24, 16);
	say(c, text.toUpperCase(), x, y + (LABEL * CAP) / 2, mono(LABEL), color);
}

/** A callout's number, in a disc centred here. */
function balloon(c: Context, n: number, x: number, y: number) {
	c.fillStyle = GOLD;
	c.beginPath();
	c.arc(x, y, 24, 0, Math.PI * 2);
	c.fill();
	say(c, String(n), x, y + (30 * CAP) / 2, mono(30, 700), BLACK, 'center');
}

/** A callout's number and its name, on a line whose middle is `y`. Where the name ends. */
function heading(c: Context, n: number, label: string, x: number, y: number) {
	balloon(c, n, x + 24, y);
	const from = x + 62;
	return from + say(c, label.toUpperCase(), from, y + (LABEL * CAP) / 2, mono(LABEL), GOLD);
}

function rule(c: Context, x0: number, x1: number, y: number) {
	if (x1 - x0 < 30) return;
	c.fillStyle = DIM;
	c.fillRect(x0, y - 1.5, x1 - x0, 3);
}

/** An arrow along a level line from `x0` to `x1`, with what it does named over it. */
function arrow(c: Context, x0: number, x1: number, y: number, color: string, label: string) {
	const way = Math.sign(x1 - x0);
	c.fillStyle = color;
	c.fillRect(Math.min(x0, x1 - way * 18), y - 2.5, Math.abs(x1 - x0) - 18, 5);
	c.beginPath();
	c.moveTo(x1, y);
	c.lineTo(x1 - way * 24, y - 14);
	c.lineTo(x1 - way * 24, y + 14);
	c.closePath();
	c.fill();
	say(c, label.toUpperCase(), (x0 + x1) / 2, y - 20, mono(LABEL), color, 'center');
}

/** A row of `n` rounds, the first `full` of them still to be fired. */
function rounds(c: Context, x: number, y: number, n: number, full: number, w: number, h: number, gap: number) {
	for (let i = 0; i < n; i++) {
		const left = x + i * (w + gap);
		c.beginPath();
		c.moveTo(left, y + h);
		c.lineTo(left, y + w / 2);
		c.arc(left + w / 2, y + w / 2, w / 2, Math.PI, 0);
		c.lineTo(left + w, y + h);
		c.closePath();
		if (i < full) {
			c.fillStyle = AMMO;
			c.fill();
		} else {
			c.save();
			c.clip();
			c.strokeStyle = AMMO;
			c.lineWidth = 6; // half of it is outside the round, and is cut off
			c.stroke();
			c.restore();
		}
	}
}

/** A slot with something in it that fires: its name, and the shots it has left out of six. */
function loaded(c: Context, name: string, x: number, y: number, w: number, h: number, shots: number) {
	frame(c, x, y, w, h, LINE, 3, PANEL);
	say(c, name.toUpperCase(), x + 18, y + 46, mono(LABEL), WHITE);
	rounds(c, x + 18, y + 66, 6, shots, 20, h - 88, 9);
}

/** A piece of armor, whole or broken. */
function shield(c: Context, x: number, y: number, w: number, h: number, broken: boolean) {
	const color = broken ? BROKEN : WHITE;
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x + w, y);
	c.lineTo(x + w, y + h * 0.45);
	c.quadraticCurveTo(x + w, y + h * 0.82, x + w / 2, y + h);
	c.quadraticCurveTo(x, y + h * 0.82, x, y + h * 0.45);
	c.closePath();
	c.lineJoin = 'round';
	c.lineWidth = 6;
	c.strokeStyle = color;
	c.setLineDash([]);
	if (!broken) {
		c.fillStyle = '#3a3935';
		c.fill();
		c.stroke();
		return;
	}
	c.stroke();
	// The crack down it, with the ground showing through.
	const mid = x + w / 2;
	const crack: [number, number][] = [
		[mid + 10, y - 6],
		[mid - 10, y + h * 0.26],
		[mid + 12, y + h * 0.5],
		[mid - 8, y + h * 0.74],
		[mid + 2, y + h + 8]
	];
	c.beginPath();
	crack.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
	c.strokeStyle = BLACK;
	c.lineWidth = 16;
	c.stroke();
	c.strokeStyle = color;
	c.lineWidth = 5;
	c.stroke();
}

/**
 * A pencil `s` long, in the page's black, leaning to the right with its point down at `x`, `y`:
 * what the site's own way into editing is marked with.
 */
function pencil(c: Context, x: number, y: number, s: number) {
	const k = s / 150;
	c.save();
	c.translate(x, y);
	c.rotate(Math.PI / 4);
	c.scale(k, k);
	c.fillStyle = BLACK;
	// The point, the wood behind it, the length of it, the band, and the rubber on its end.
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(-7, -14);
	c.lineTo(7, -14);
	c.closePath();
	c.fill();
	c.beginPath();
	c.moveTo(-9.5, -19);
	c.lineTo(9.5, -19);
	c.lineTo(16, -32);
	c.lineTo(-16, -32);
	c.closePath();
	c.fill();
	c.fillRect(-16, -116, 32, 78);
	c.fillRect(-16, -132, 32, 10);
	c.fillRect(-16, -150, 32, 13);
	c.restore();
}

/** A cloud, `w` across, standing on `y`. */
function cloud(c: Context, x: number, y: number, w: number) {
	const s = w / 80;
	const lobes: [number, number, number][] = [
		[20, -18, 18],
		[44, -30, 24],
		[64, -16, 16]
	];
	const shape = () => {
		c.beginPath();
		for (const [cx, cy, r] of lobes) {
			c.moveTo(x + (cx + r) * s, y + cy * s);
			c.arc(x + cx * s, y + cy * s, r * s, 0, Math.PI * 2);
		}
		c.rect(x + 20 * s, y - 18 * s, 44 * s, 18 * s);
	};
	shape();
	c.strokeStyle = GOLD;
	c.lineWidth = 10;
	c.lineJoin = 'round';
	c.setLineDash([]);
	c.stroke();
	shape();
	c.fillStyle = BLACK;
	c.fill();
}

/** An arrow pointing up and to the right, as on a link that goes somewhere else: `s` across. */
function away(c: Context, x: number, y: number, s: number, color: string) {
	c.strokeStyle = color;
	c.lineWidth = 5;
	c.lineCap = 'butt';
	c.lineJoin = 'miter';
	c.setLineDash([]);
	c.beginPath();
	c.moveTo(x, y + s);
	c.lineTo(x + s, y);
	c.moveTo(x + s * 0.25, y);
	c.lineTo(x + s, y);
	c.lineTo(x + s, y + s * 0.75);
	c.stroke();
}

/** The part of the page that is a link to `href`: this rectangle of it, in px. */
function linked(href: string, x: number, y: number, w: number, h: number): Link {
	return { href, u: [x / W, (x + w) / W], v: [1 - (y + h) / H, 1 - y / H] };
}

/** The page, and where on it the two links are: the game's name, and the site's address. */
export function printExplainer(): { canvas: HTMLCanvasElement; links: Link[] } {
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.textBaseline = 'alphabetic';
	const links: Link[] = [];

	c.fillStyle = BLACK;
	c.fillRect(0, 0, W, H);

	// The site's name, in its own face, the width of the page by its ink.
	{
		const text = COPY.title.toUpperCase();
		c.font = `100px ${DISPLAY}`;
		c.textAlign = 'left';
		const m = c.measureText(text);
		// A px short of the margins either side, for what the ink gains in being drawn.
		const scale = (WIDE - 2) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
		say(c, text, EDGE + 1 + m.actualBoundingBoxLeft * scale, 178, `${100 * scale}px ${DISPLAY}`, WHITE);
	}

	// What it is. The game's name is a link to the game, and is only underlined to say so.
	{
		const size = 36;
		const base = 228;
		const at = COPY.tagline.indexOf(COPY.game.name);
		const parts = at < 0 ? [COPY.tagline] : [COPY.tagline.slice(0, at), COPY.game.name, COPY.tagline.slice(at + COPY.game.name.length)];
		let x = EDGE;
		parts.forEach((part, i) => {
			const w = say(c, part, x, base, sans(size), WHITE);
			if (i === 1) {
				c.fillRect(x, base + 6, w, 3);
				links.push(linked(COPY.game.href, x - 10, base - size - 6, w + 20, size + 24));
			}
			x += w;
		});
	}

	// The one thing to take away, on a plate of the box's gold.
	{
		const top = 256;
		const tall = 196;
		c.fillStyle = GOLD;
		c.fillRect(EDGE, top, WIDE, tall);
		c.font = sans(100, 800);
		const widest = Math.max(...COPY.headline.map((line) => c.measureText(line).width));
		const size = Math.min(88, (100 * (WIDE - 240)) / widest);
		const pitch = size * 1.04;
		const first = top + (tall - (size * 0.72 + pitch * (COPY.headline.length - 1))) / 2 + size * 0.72;
		COPY.headline.forEach((line, i) => say(c, line, EDGE + 38, first + i * pitch, sans(size, 800), BLACK));
		pencil(c, W - EDGE - 160, top + tall - 30, 150);
	}

	// 1. The two modes: a switch, with what each is for on its own side.
	{
		const y = 496;
		rule(c, heading(c, 1, COPY.modes.label, EDGE, y) + 20, W - EDGE, y);
		const mid = W / 2;
		const level = 562; // the middle of the switch, and of the modes' names
		const reach = 95; // half the switch
		round(c, mid - reach, level - 40, reach * 2, 80, 40);
		c.fillStyle = PANEL;
		c.fill();
		c.strokeStyle = GOLD;
		c.lineWidth = 5;
		c.setLineDash([]);
		c.stroke();
		// Thrown to play; where it goes for edit is dotted in.
		c.fillStyle = GOLD;
		c.beginPath();
		c.arc(mid - reach + 40, level, 27, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = DIM;
		c.lineWidth = 4;
		c.setLineDash([9, 8]);
		c.beginPath();
		c.arc(mid + reach - 40, level, 25, 0, Math.PI * 2);
		c.stroke();
		c.setLineDash([]);
		const name = 48;
		const sides = [
			{ mode: COPY.modes.play, x: mid - reach - 34, align: 'right' as const, way: -1 },
			{ mode: COPY.modes.edit, x: mid + reach + 34, align: 'left' as const, way: 1 }
		];
		for (const { mode, x, align, way } of sides) {
			c.fillStyle = GOLD;
			c.fillRect(Math.min(x - way * 8, mid + way * reach), level - 2.5, 26, 5);
			say(c, mode.name.toUpperCase(), x, level + (name * CAP) / 2, mono(name, 700), WHITE, align);
			tell(c, mode.text, x, level + 66, way < 0 ? x - EDGE : W - EDGE - x, align);
		}
	}

	// 2. Items: the slots, what is in them, and the locker, with what goes between drawn in.
	{
		const y = 728;
		const named = heading(c, 2, COPY.items.label, EDGE, y);
		const said = named + 22 + say(c, COPY.items.text, named + 22, y + 12, sans(BODY), WHITE);
		rule(c, said + 20, W - EDGE, y);

		const top = 788;
		const foot = 1196;
		const carried = { x: EDGE, w: 660 };
		const locker = { x: 850, w: W - EDGE - 850 };
		const it = COPY.items;

		// What is carried.
		frame(c, carried.x, top, carried.w, foot - top, GOLD, 5);
		tab(c, it.slots, carried.x + 26, top, GOLD);
		const left = carried.x + 26;
		const right = carried.x + carried.w - 26;
		const slot = { w: 206, h: 140, y: top + 42 };
		// Ammo is an item like any other, and reloading takes from it.
		frame(c, left, slot.y, slot.w, slot.h, LINE, 3, PANEL);
		say(c, it.ammo.toUpperCase(), left + 18, slot.y + 46, mono(LABEL), WHITE);
		rounds(c, left + 18, slot.y + 66, 7, 7, 15, 23, 9.5);
		rounds(c, left + 18, slot.y + 95, 7, 7, 15, 23, 9.5);
		loaded(c, it.weapon, right - slot.w, slot.y, slot.w, slot.h, 4);
		arrow(c, left + slot.w + 12, right - slot.w - 12, slot.y + 92, AMMO, it.reload);

		// Armor, which breaks, and stays broken until it is repaired.
		const armor = { y: slot.y + slot.h + 24, h: foot - 24 - (slot.y + slot.h + 24) };
		frame(c, left, armor.y, right - left, armor.h, LINE, 3, PANEL);
		say(c, it.armor.toUpperCase(), left + 18, armor.y + 46, mono(LABEL), WHITE);
		const plate = { w: 72, h: 90, y: armor.y + armor.h - 18 - 90 };
		const first = left + 18;
		const last = right - 18 - plate.w;
		const second = (first + last) / 2;
		shield(c, first, plate.y, plate.w, plate.h, false);
		shield(c, second, plate.y, plate.w, plate.h, true);
		shield(c, last, plate.y, plate.w, plate.h, false);
		const level = plate.y + plate.h / 2 + 6;
		arrow(c, first + plate.w + 14, second - 14, level, BROKEN, it.breaks);
		arrow(c, second + plate.w + 14, last - 14, level, WHITE, it.repair);

		// The locker, and something in it that was put there empty.
		frame(c, locker.x, top, locker.w, foot - top, STORED, 5);
		tab(c, it.locker, locker.x + 26, top, STORED);
		tell(c, it.lockerText, locker.x + 22, top + 68, locker.w - 44);
		loaded(c, it.weapon, locker.x + 22, foot - 24 - slot.h, locker.w - 44, slot.h, 0);

		// And the ways between the two.
		const out = carried.x + carried.w;
		arrow(c, out + 12, locker.x - 12, slot.y + 92, STORED, it.store);
		arrow(c, locker.x - 12, out + 12, level, STORED, it.take);
	}

	// 3 to 6. The rest of what the sheet does, two to a row.
	{
		const gap = 20;
		const wide = (WIDE - gap) / 2;
		let y = 1256;
		for (let i = 0; i < COPY.also.length; i += 2) {
			let lines = 1;
			COPY.also.slice(i, i + 2).forEach((point, col) => {
				const x = EDGE + col * (wide + gap);
				heading(c, 3 + i + col, point.label, x, y);
				c.font = sans(BODY);
				// Under its name, not its number.
				lines = Math.max(lines, wrap(c, point.text, wide - 62).length);
				tell(c, point.text, x + 62, y + 60, wide - 62);
			});
			y += 60 + lines * PITCH + 30;
		}
	}

	// The foot: where the sheet is kept, and where to go for it. The address is the page's one link
	// in colour.
	{
		rule(c, EDGE, W - EDGE, 1530);
		cloud(c, EDGE + 5, 1610, 60);
		COPY.cloud.forEach((line, i) => say(c, line, EDGE + 84, 1578 + i * 42, sans(BODY), WHITE));
		const size = 40;
		const base = 1608;
		const mark = 26;
		const end = W - EDGE - mark - 14;
		const w = say(c, COPY.site.name, end, base, mono(size, 700), LINKED, 'right');
		c.fillRect(end - w, base + 9, w, 4);
		away(c, end + 12, base - mark - 2, mark, LINKED);
		links.push(linked(COPY.site.href, end - w - 10, base - size - 6, w + mark + 34, size + 24));
	}

	return { canvas, links };
}
