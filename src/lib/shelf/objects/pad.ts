// The pad that is in the game's box (see mothersheet.ts, which makes the box): character sheets
// to tear off, bound along their top edge with a strip of red padding compound, on a back of grey
// card. Its front sheet is not one of them: it says what Mothersheet is, in the box's colours
// (what it says is in the catalogue). Held up, a press tears the top sheet off, which falls out
// of the bottom of the window, and under the last of them a press on the bare card has the pad
// put away. How many have gone is remembered for as long as the page is loaded.

import {
	Box3,
	BoxGeometry,
	BufferGeometry,
	CanvasTexture,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	Quaternion,
	RepeatWrapping,
	SRGBColorSpace,
	Vector3,
	type Object3D
} from 'three';
import manrope from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url';
import martian from '@fontsource-variable/martian-mono/files/martian-mono-latin-wght-normal.woff2?url';
import { catalogue, type Pad } from '../catalogue.ts';
import { handLength, marker, type Mark } from '../hand.ts';
import { mesh, printed, smooth } from '../parts.ts';
import { printExplainer } from './explainer.ts';
import type { Link, Press, Works } from '../types.ts';

/**
 * How many tears it takes to get to the card: one for the front sheet, and one for each of the
 * four character sheets under it.
 */
export const TEARS = 5;
// The pad: upright, of the proportions its sheets are printed at. A sheet is this thick, which is
// thicker than paper is, so that the stack shows; the card it is backed with is thicker again.
const PRINT = { W: 1100, H: 1540 };
export const PAD = { w: 0.44, h: (0.44 * PRINT.H) / PRINT.W, sheet: 0.0016, back: 0.0035 };
// The padding compound: brushed over the top edge of the stack, where it is this thick, and
// lapping this far down the front of the top sheet, which it stands this far off. It starts this
// far forward of the card's back.
const GLUE = { band: 0.016, cap: 0.0012, lip: 0.0008, from: 0.0005 };

// --- What it keeps, whatever becomes of the scene ---------------------------------------------

// How many sheets have been torn off, the front sheet among them.
let torn = 0;
// The bare card has been pressed: the box has not yet been told (see padDone).
let finished = false;
// What puts back on the pad that is built whatever lies loose on it (see padShut).
let restock: (() => void) | undefined;

/**
 * Whether the pad has been pressed with no sheet left on it, which is to have it put away, box and
 * all: true only the once. The box asks, since it is the box that is held (see gameBox in
 * mothersheet.ts).
 */
export function padDone() {
	const was = finished;
	finished = false;
	return was;
}

/**
 * The box's lid is back on, with the pad under it. Whatever sheets had been torn off are in there
 * with it, and lie loose on top of it the next time the lid comes off.
 */
export function padShut() {
	restock?.();
}

// --- Its printing -------------------------------------------------------------------------------

const { W, H } = PRINT;
// How much of the top of a sheet is under the compound, in px: nothing is printed there.
const BOUND = Math.round((GLUE.band / PAD.h) * H);

const SANS_FACE = 'Pad Manrope';
const MONO_FACE = 'Pad Martian';
const SANS = `'${SANS_FACE}', system-ui, sans-serif`;
const MONO = `'${MONO_FACE}', ui-monospace, monospace`;
// The face the box's name is set in, which the box's lettering has fetched (see loadGame).
const DISPLAY = 'Monoton, system-ui, sans-serif';
const sans = (px: number, weight = 500) => `${weight} ${px}px ${SANS}`;
const mono = (px: number, weight = 600) => `${weight} ${px}px ${MONO}`;
const display = (px: number) => `${px}px ${DISPLAY}`;

// The box's colours (see mothersheet.ts), which the front sheet is printed in.
const BLACK = '#070708';
const GOLD = '#b8a273';
const WHITE = '#f1efe9';
const SOFT_WHITE = '#d6d3ca'; // the white of what is not the first thing to be read
// The character sheets: black ink on white paper, and in red what is a link to the site.
const PAPER = '#f5f4f0';
const INK = '#131315';
const LINK = '#c9241c'; // what is printed on the character sheet as a link
const SOFT = '#4b4b4e'; // the ink of the small print
const RULE = '#a9a8a4'; // the lines to write on
// The compound, and the card the pad is backed with.
const RED = '#a3211c';
const CARD = '#8b806e';
const STAMP = '#3a3329';
// What someone has written on the card in the lower right, in the red marker the shelf's other
// writing is in (see hand.ts), but in a worse state: two lines, the second with its word gone over
// and over underneath. Each line's right end is this far in from the card's right edge, in its
// width, and its foot this far up from the card's foot, in its height.
const SCRAWL = {
	lines: [
		{ text: 'he turned into', in: 0.1, up: 0.25, tilt: -0.36 },
		{ text: 'a DOOR?', in: 0.1, up: 0.15, tilt: -0.4, under: [2, 4] as const }
	],
	high: 0.06, // how tall a capital is, in the card's width
	shake: 1.8
};

/** Fetch the faces the pad's sheets are set in. Whatever cannot be had is done without. */
export async function loadPad() {
	const faces = [
		new FontFace(SANS_FACE, `url(${manrope})`, { weight: '200 800' }),
		new FontFace(MONO_FACE, `url(${martian})`, { weight: '100 800' })
	];
	await Promise.allSettled(faces.map((face) => face.load().then((loaded) => document.fonts.add(loaded))));
}

type Context = CanvasRenderingContext2D;

function blank(w = W, h = H) {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const c = canvas.getContext('2d')!;
	c.textBaseline = 'alphabetic';
	return { canvas, c };
}

/** The same numbers every time, between 0 and 1: what is scattered is scattered the same way. */
const dice = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

/**
 * A line of type in one face and colour, its letters this far apart: set from `x`, about it or up
 * to it, on the baseline `y`. How wide it came out.
 */
function line(
	c: Context,
	text: string,
	x: number,
	y: number,
	font: string,
	color: string,
	tracking = 0,
	align: CanvasTextAlign = 'left'
) {
	c.font = font;
	c.letterSpacing = `${tracking}px`;
	c.textAlign = align;
	c.fillStyle = color;
	// The space after its last letter is no part of the line.
	c.fillText(text, x + (align === 'center' ? tracking / 2 : align === 'right' ? tracking : 0), y);
	const wide = c.measureText(text).width - tracking;
	c.letterSpacing = '0px';
	c.textAlign = 'left';
	return wide;
}

/** How wide `text` is in this face, its letters this far apart. */
function measured(c: Context, text: string, font: string, tracking = 0) {
	c.font = font;
	c.letterSpacing = `${tracking}px`;
	const wide = c.measureText(text).width - tracking;
	c.letterSpacing = '0px';
	return wide;
}

/** `text` broken into lines no wider than `width`, in this face. */
function wrapped(c: Context, text: string, width: number, font: string) {
	c.font = font;
	const lines: string[] = [];
	for (const word of text.split(' ')) {
		const last = lines[lines.length - 1];
		if (last !== undefined && c.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	return lines;
}

/**
 * `text` in the game's own face: centred here, and as large as fits in `w` by `h`, going by its
 * ink and not the space the face allows round it. The face is all fine stripes, so whatever is
 * behind it is covered in the `ground`, and a little way round.
 */
function lettered(c: Context, text: string, x: number, y: number, w: number, h: number, ink: string, ground: string) {
	c.textAlign = 'center';
	c.font = display(100);
	const m = c.measureText(text);
	const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
	const tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
	const scale = Math.min(w / wide, h / tall);
	c.font = display(100 * scale);
	const left = x + ((m.actualBoundingBoxLeft - m.actualBoundingBoxRight) * scale) / 2;
	const base = y + ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * scale) / 2;
	c.lineJoin = 'round';
	c.strokeStyle = ground;
	c.lineWidth = Math.min(tall * scale * 0.16, 22);
	c.strokeText(text, left, base);
	c.fillStyle = ink;
	c.fillText(text, left, base);
	c.textAlign = 'left';
}

/** An arrow pointing up and to the right, as on a link that goes somewhere else: `s` across. */
function away(c: Context, x: number, y: number, s: number, color: string) {
	c.strokeStyle = color;
	c.lineWidth = s * 0.16;
	c.lineCap = 'butt';
	c.lineJoin = 'miter';
	c.beginPath();
	c.moveTo(x, y + s);
	c.lineTo(x + s, y);
	c.moveTo(x + s * 0.28, y);
	c.lineTo(x + s, y);
	c.lineTo(x + s, y + s * 0.72);
	c.stroke();
}

/** The part of a sheet that is a link to `href`: this rectangle of it, in px. */
function linked(href: string, x: number, y: number, w: number, h: number): Link {
	return { href, u: [x / W, (x + w) / W], v: [1 - (y + h) / H, 1 - y / H] };
}

/**
 * What the compound leaves along the top edge of a sheet, where it held it: a thin red smear,
 * thicker in some places than others. It shows on a sheet that has been torn off. On one that is
 * still bound it is under the strip.
 */
function residue(c: Context, across: number, deep: number, random: () => number) {
	c.fillStyle = RED;
	let thick = 0.5;
	for (let x = 0; x < across; x += 3) {
		thick = Math.min(1, Math.max(0.15, thick + (random() - 0.5) * 0.3));
		c.globalAlpha = 0.3 + 0.35 * random();
		c.fillRect(x, 0, 3, deep * thick);
	}
	c.globalAlpha = 1;
}

/**
 * A character sheet, blank: black on white, to be filled in with a pencil. It is laid out for
 * this pad and is nobody else's sheet: boxes with two corners cut off, each named on a black
 * tab, for what the sheet at the site keeps.
 */
function characterSheet(says: Pad) {
	const { canvas, c } = blank();
	c.fillStyle = PAPER;
	c.fillRect(0, 0, W, H);
	const L = 58;
	const R = W - L;
	const WIDE = R - L;

	/** A box with two of its corners cut off, named on a black tab at its top left. */
	const panel = (x: number, y: number, w: number, h: number, name: string) => {
		const CUT = 16;
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(x + w - CUT, y);
		c.lineTo(x + w, y + CUT);
		c.lineTo(x + w, y + h);
		c.lineTo(x + CUT, y + h);
		c.lineTo(x, y + h - CUT);
		c.closePath();
		c.strokeStyle = INK;
		c.lineWidth = 3;
		c.lineJoin = 'miter';
		c.stroke();
		c.fillStyle = INK;
		c.fillRect(x - 1.5, y - 1.5, measured(c, name, mono(17, 700), 3) + 30, 31);
		line(c, name, x + 13, y + 20, mono(17, 700), PAPER, 3);
	};
	/** A small label, as over a line or under a box. */
	const caption = (text: string, x: number, y: number, align: CanvasTextAlign = 'left', color = SOFT) =>
		line(c, text, x, y, mono(15, 700), color, 1.5, align);
	/** A line to write on. */
	const rule = (x: number, y: number, w: number, color = RULE) => {
		c.fillStyle = color;
		c.fillRect(x, y, w, 2);
	};
	/** A square to tick. */
	const tick = (x: number, y: number, s: number) => {
		c.strokeStyle = INK;
		c.lineWidth = 2;
		c.strokeRect(x + 1, y + 1, s - 2, s - 2);
	};
	/** A box to write a number in: square, with two corners cut off, or round. */
	const well = (x: number, y: number, s: number, round: boolean) => {
		const CUT = 14;
		c.beginPath();
		if (round) c.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
		else {
			c.moveTo(x, y);
			c.lineTo(x + s - CUT, y);
			c.lineTo(x + s, y + CUT);
			c.lineTo(x + s, y + s);
			c.lineTo(x + CUT, y + s);
			c.lineTo(x, y + s - CUT);
			c.closePath();
		}
		c.strokeStyle = INK;
		c.lineWidth = 4;
		c.stroke();
	};

	// Whose sheet this is, over a heavy rule.
	c.font = display(100);
	const name = says.title.toUpperCase();
	const size = Math.min(66, (100 * 470) / c.measureText(name).width);
	c.font = display(size);
	// Its name is a link to it, and is printed as the one at the sheet's foot is: in red.
	c.fillStyle = LINK;
	c.textAlign = 'left';
	c.fillText(name, L - size * 0.04, BOUND + 86);
	const links = [linked(says.site.href, L - 6, BOUND + 86 - size, c.measureText(name).width + 12, size + 14)];
	line(c, 'PAPER EDITION', R, BOUND + 56, mono(22, 700), INK, 6, 'right');
	line(c, says.tagline.replace(/\.$/, '').toUpperCase(), R, BOUND + 86, mono(15, 600), SOFT, 1.5, 'right');
	c.fillStyle = INK;
	c.fillRect(L, BOUND + 106, WIDE, 5);

	// Who it is.
	let y = BOUND + 128;
	for (const [label, x, w, row] of [
		['PLAYER', L, 300, 0],
		['CHARACTER NAME', L + 320, 400, 0],
		['PRONOUNS', L + 740, WIDE - 740, 0],
		['CLASS', L, 300, 1],
		['TRINKET', L + 320, 400, 1],
		['PATCH', L + 740, WIDE - 740, 1]
	] as const) {
		caption(label, x, y + 14 + row * 60, 'left', INK);
		rule(x, y + 50 + row * 60, w, INK);
	}

	// What it is made of: four stats and three saves, a number to each.
	y += 132;
	const stats = { x: L, w: 574, h: 196 };
	const saves = { x: L + 590, w: WIDE - 590, h: 196 };
	panel(stats.x, y, stats.w, stats.h, 'STATS');
	['STRENGTH', 'SPEED', 'INTELLECT', 'COMBAT'].forEach((stat, n) => {
		const x = stats.x + (stats.w * (n + 0.5)) / 4;
		well(x - 46, y + 50, 92, false);
		caption(stat, x, y + 170, 'center', INK);
	});
	panel(saves.x, y, saves.w, saves.h, 'SAVES');
	['SANITY', 'FEAR', 'BODY'].forEach((save, n) => {
		const x = saves.x + (saves.w * (n + 0.5)) / 3;
		well(x - 46, y + 50, 92, true);
		caption(save, x, y + 170, 'center', INK);
	});

	// What changes at the table: a number now, and the number it is out of.
	y += 212;
	const each = (WIDE - 3 * 16) / 4;
	(
		[
			['HEALTH', 'MAXIMUM'],
			['WOUNDS', 'MAXIMUM'],
			['STRESS', 'MINIMUM']
		] as const
	).forEach(([gauge, limit], n) => {
		const x = L + n * (each + 16);
		panel(x, y, each, 166, gauge);
		const w = 78;
		const left = x + each / 2 - w - 16;
		const right = x + each / 2 + 16;
		c.strokeStyle = INK;
		c.lineWidth = 3;
		c.strokeRect(left, y + 50, w, 68);
		c.strokeRect(right, y + 50, w, 68);
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(x + each / 2 - 7, y + 112);
		c.lineTo(x + each / 2 + 7, y + 56);
		c.stroke();
		caption('CURRENT', left + w / 2, y + 142, 'center');
		caption(limit, right + w / 2, y + 142, 'center');
	});
	{
		// What is worn: its points on a shield, a line to name it on, and whether it has been broken.
		const x = L + 3 * (each + 16);
		panel(x, y, each, 166, 'ARMOR');
		const sx = x + 62;
		c.beginPath();
		c.moveTo(sx - 38, y + 48);
		c.lineTo(sx + 38, y + 48);
		c.lineTo(sx + 38, y + 92);
		c.quadraticCurveTo(sx + 34, y + 128, sx, y + 146);
		c.quadraticCurveTo(sx - 34, y + 128, sx - 38, y + 92);
		c.closePath();
		c.strokeStyle = INK;
		c.lineWidth = 3.5;
		c.stroke();
		rule(x + 118, y + 94, each - 118 - 20);
		tick(x + 118, y + 114, 20);
		caption('BROKEN', x + 146, y + 129, 'left', INK);
	}

	// What it can do, and what it carries.
	y += 182;
	const skills = { x: L, w: 410, h: 416 };
	const slots = { x: L + 426, w: WIDE - 426, h: 416 };
	panel(skills.x, y, skills.w, skills.h, 'SKILLS');
	{
		// Three lists, one under another: what each is worth is against its name.
		let at = y + 26;
		for (const [rank, worth, rows] of [
			['TRAINED', '+10', 4],
			['EXPERT', '+15', 3],
			['MASTER', '+20', 2]
		] as const) {
			at += 28;
			caption(rank, skills.x + 22, at, 'left', INK);
			caption(worth, skills.x + skills.w - 22, at, 'right');
			for (let n = 0; n < rows; n++) rule(skills.x + 22, (at += 29.5), skills.w - 44);
			at += 8;
		}
	}
	panel(slots.x, y, slots.w, slots.h, 'ITEM SLOTS');
	caption('ONE FOR EVERY FIVE POINTS OF STRENGTH', slots.x + 22, y + 48);
	caption('USES', slots.x + slots.w - 45, y + 48, 'center');
	for (let n = 0; n < 10; n++) {
		const at = y + 82 + n * 34;
		line(c, String(n + 1).padStart(2, '0'), slots.x + 22, at, mono(16, 700), INK, 1);
		rule(slots.x + 62, at, slots.w - 62 - 86);
		c.strokeStyle = INK;
		c.lineWidth = 2;
		c.strokeRect(slots.x + slots.w - 68, at - 22, 46, 24);
	}

	// What it shoots with: the shots in each, to be struck off. And beside that, what it does when
	// it panics.
	y += 432;
	const weapons = { x: L, w: 640 };
	const panic = { x: L + 656, w: WIDE - 656 };
	panel(weapons.x, y, weapons.w, 150, 'WEAPONS');
	const columns = { name: L + 22, damage: L + 300, shots: L + 430 };
	caption('NAME', columns.name, y + 50);
	caption('DAMAGE', columns.damage, y + 50);
	caption('SHOTS', columns.shots, y + 50);
	for (const at of [y + 86, y + 128]) {
		rule(columns.name, at, columns.damage - columns.name - 22);
		rule(columns.damage, at, columns.shots - columns.damage - 22);
		c.strokeStyle = INK;
		c.lineWidth = 2;
		for (let n = 0; n < 6; n++) {
			c.beginPath();
			c.arc(columns.shots + 11 + n * 31, at - 11, 10, 0, Math.PI * 2);
			c.stroke();
		}
	}
	panel(panic.x, y, panic.w, 150, 'PANIC RESPONSE');
	for (const at of [y + 72, y + 100, y + 128]) rule(panic.x + 22, at, panic.w - 44);

	// And the rest: lines to write on. A condition has three squares after it, to tick as it is treated.
	y += 166;
	const conditions = { x: L, w: 420 };
	const rest = (WIDE - conditions.w - 2 * 16) / 2;
	panel(conditions.x, y, conditions.w, 170, 'CONDITIONS');
	const treated = conditions.x + conditions.w - 22 - 3 * 18 - 2 * 8;
	caption('TREATMENT', conditions.x + conditions.w - 22, y + 46, 'right');
	for (let row = 0; row < 4; row++) {
		const at = y + 74 + row * 28;
		rule(conditions.x + 22, at, treated - 14 - (conditions.x + 22));
		for (let n = 0; n < 3; n++) tick(treated + n * 26, at - 18, 18);
	}
	['STORAGE LOCKER', 'NOTES'].forEach((kept, n) => {
		const x = L + conditions.w + 16 + n * (rest + 16);
		panel(x, y, rest, 170, kept);
		for (let row = 0; row < 4; row++) rule(x + 22, y + 66 + row * 28, rest - 44);
	});

	// Where the other kind of sheet is.
	const foot = y + 170 + 44;
	// The best that has been done with it, in a ring, as the site keeps it.
	caption('HIGH SCORE', L + 2 * 21 + 14, foot, 'left', INK);
	c.beginPath();
	c.arc(L + 21, foot - 6, 21, 0, Math.PI * 2);
	c.strokeStyle = INK;
	c.lineWidth = 3;
	c.stroke();
	// Its address is a link too, printed as its name is at the top, and underlined.
	const address = says.site.name.toUpperCase();
	const wide = measured(c, address, mono(22, 700), 1.5);
	line(c, address, R, foot, mono(22, 700), LINK, 1.5, 'right');
	c.fillStyle = LINK;
	c.fillRect(R - wide, foot + 6, wide, 3);
	// A finger is not fine: it is one for a little way round what is printed.
	links.push(linked(says.site.href, R - wide - 10, foot - 34, wide + 20, 54));

	residue(c, W, 7, dice(11));
	return { canvas, links };
}

/**
 * The card the pad is backed with: grey-brown chipboard, flecked, and stamped in the middle with
 * the game's mark and nothing else. It is printed smaller than the sheets are: there is nothing
 * fine on it.
 */
function backing(says: Pad) {
	const w = 520;
	const h = Math.round((w * H) / W);
	const { canvas, c } = blank(w, h);
	c.fillStyle = CARD;
	c.fillRect(0, 0, w, h);
	const random = dice(23);
	// Flecks, lighter and darker, and short fibres lying every way.
	for (let n = 0; n < 14000; n++) {
		c.fillStyle = random() < 0.5 ? '#ffffff' : '#000000';
		c.globalAlpha = 0.03 + 0.09 * random();
		const size = 1 + 2 * random();
		c.fillRect(random() * w, random() * h, size, size);
	}
	c.lineWidth = 1;
	for (let n = 0; n < 1600; n++) {
		const x = random() * w;
		const y = random() * h;
		const a = random() * Math.PI;
		const l = 3 + 9 * random();
		c.strokeStyle = random() < 0.6 ? '#d9cfba' : '#4a4236';
		c.globalAlpha = 0.1 + 0.2 * random();
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
		c.stroke();
	}
	// The stamp, a little uneven, as a rubber one is.
	c.globalAlpha = 0.72;
	c.font = display(150);
	c.textAlign = 'center';
	c.fillStyle = STAMP;
	// In the middle of the card, by the letter's own height.
	c.textBaseline = 'middle';
	c.fillText(says.title[0].toUpperCase(), w / 2, h / 2);
	c.textBaseline = 'alphabetic';
	c.textAlign = 'left';
	c.globalAlpha = 1;
	scrawl(c, w, h);
	return canvas;
}

/** The writing on the card (see SCRAWL), on a card `w` by `h`. */
function scrawl(c: Context, w: number, h: number) {
	const high = SCRAWL.high * w;
	const marks: Mark[] = SCRAWL.lines.flatMap(({ text, in: inset, up, tilt, ...line }): Mark[] => {
		const long = handLength(text) * high;
		const at: [number, number] = [w * (1 - inset) - long * Math.cos(tilt), h * (1 - up) - long * Math.sin(tilt)];
		const word = { text, at, high, tilt, shake: SCRAWL.shake };
		if (!('under' in line)) return [{ word }];
		// Only some of its letters are underlined, and the hand underlines from a word's first
		// letter: so those are a word of their own, set on from where the ones before them end.
		const [from, count] = line.under;
		const before = text.slice(0, from);
		const along = (handLength(before) + 0.24) * high; // and the gap after its last letter
		const later: [number, number] = [at[0] + along * Math.cos(tilt), at[1] + along * Math.sin(tilt)];
		return [
			{ word: { ...word, text: before } },
			{ word: { ...word, text: text.slice(from), at: later, under: count, hard: true } }
		];
	});
	marker(c, high * 0.17, marks);
}

/**
 * The edges of a stack of sheets, seen from the side: one sheet of it, white with a line where it
 * meets the next, to be repeated for as many as there are. The sheets are stacked across the
 * picture, or up it.
 */
function edges(across: boolean) {
	const { canvas, c } = blank(across ? 8 : 2, across ? 2 : 8);
	c.fillStyle = '#e4e2da';
	c.fillRect(0, 0, 8, 8);
	c.fillStyle = '#8f8d86';
	c.fillRect(0, 0, across ? 2 : 8, across ? 8 : 2);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.wrapS = map.wrapT = RepeatWrapping;
	return map;
}

/**
 * The pad's printing: its front sheet, with where on it the link is, the character sheet that
 * every other sheet of it is, and its card.
 */
export function printPad(says: Pad) {
	// The front sheet is printed by itself (see explainer.ts), larger than the others are and of the
	// same shape. Along its top edge, as along theirs, is what the compound leaves.
	const front = printExplainer();
	residue(front.canvas.getContext('2d')!, front.canvas.width, 8, dice(7));
	return { front, sheet: characterSheet(says), card: backing(says) };
}

// --- The pad itself -----------------------------------------------------------------------------

// A sheet is torn off by its bottom edge, which is lifted toward whoever is tearing it: the
// sheet comes up off the pad from there to the compound, one bottom corner ahead of the other by
// this share of the time it takes, until all of it stands off the pad at this angle (radians),
// going round where it leaves the compound in a bend of about this radius. That takes this long.
const PEEL = { tip: 0.6, r: 0.07, lead: 0.3, takes: 0.36 };
// Then it is free, and falls: this fast to start with, and faster by this much every second,
// until it has gone this far, which is out of the bottom of the window: the tallest there is, a
// phone's, shows about half as far below the middle of the pad, and the sheet's top edge starts
// 0.3 above that. It comes this much nearer as it goes, and loses this share of its tip.
const FALL = { from: 0.45, faster: 10, far: 1.3, nearer: 0.1, flatter: 0.6 };
// On the pad's way back to the box, whatever is in the air is done with this many times as fast.
const HURRY = 3;
// A sheet that was torn off before lies loose on the pad when the box is next opened: this far
// from the middle of it, turned this far (radians), and this far off what is under it. It is
// clear of the compound, which shows above it. Its top edge, where it was torn, has curled up
// this far (radians), over about this much of its length. The character sheet has curled less:
// the front sheet lies on it, askew the other way, and its edge would come up through that.
const LOOSE = {
	front: { x: 0.004, y: -0.026, skew: 0.035, up: 0.0046, curl: 0.8 },
	sheet: { x: -0.005, y: -0.024, skew: -0.022, up: 0.0023, curl: 0.3 },
	over: 0.02
};
// What a loose sheet keeps the light off: its own shape and this much more all round, this far
// across and down from it, this far under it, and this dark. It goes in this long when the sheet
// does.
const SHADE = { more: 0.006, x: 0.0015, y: -0.002, under: 0.0011, dark: 0.34, goes: 0.15 };
// How many sheets can be off the pad at once, lying loose on it or in the air.
const SPARE = 3;
// How many strips a sheet is made of, from its top edge down: narrower toward the top, where it
// bends most tightly.
const STRIPS = 28;

/**
 * The pad that is in the game's box. In the box it lies flat, its top edge to the box's back end.
 * Out of it, it stands facing out of its group, its middle where the scene brings in front of the
 * camera. What a press does then depends on what is on top (see `press`).
 */
export function pad() {
	const { w, h, sheet: T, back: BACK } = PAD;
	const says = catalogue.find((entry) => entry.id === 'manual')!.pad!;
	const print = printPad(says);

	// Everything gives off a little light of its own once it is out of the box, as the clipping does
	// (see `lay`): it is held nearer the camera than the light on what is held reaches.
	const lit: MeshStandardMaterial[] = [];
	// That light is less the more a face is turned from whoever is looking at it, down to this
	// share of it edge on. It is nearly all the light there is on a sheet, so it is what shows one
	// to be coming up off the pad as it is torn.
	const EDGE_ON = 0.12;
	const glowing = (material: MeshStandardMaterial) => {
		material.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace(
				'#include <emissivemap_fragment>',
				`#include <emissivemap_fragment>
	float leafFacing = min( 1.0, 1.05 * abs( dot( normal, normalize( vViewPosition ) ) ) );
	totalEmissiveRadiance *= mix( ${EDGE_ON.toFixed(3)}, 1.0, leafFacing * leafFacing );`
			);
		};
		lit.push(material);
		return material;
	};
	const inked = (map: CanvasTexture, roughness = 0.9) =>
		glowing(new MeshStandardMaterial({ roughness, map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 }));
	const plain = (color: string, roughness: number) =>
		glowing(new MeshStandardMaterial({ roughness, color, emissive: color, emissiveIntensity: 0 }));
	// One picture of each thing, however many sheets show it.
	const faces = { front: inked(printed(print.front.canvas)), sheet: inked(printed(print.sheet.canvas)) };
	const unprinted = plain(PAPER, 0.9); // the back of a sheet
	const card = inked(printed(print.card), 0.95);
	const sides = { across: edges(true), up: edges(false) };
	const edge = { across: inked(sides.across), up: inked(sides.up) };
	const compound = plain(RED, 0.45);
	const none = new MeshBasicMaterial({ visible: false });

	/**
	 * A part of the pad that is in nobody's way while it is not shown: three.js finds what is under
	 * the pointer without asking whether it can be seen.
	 */
	const unhidden = <Part extends Mesh>(part: Part, shown: Object3D = part) => {
		const find = part.raycast;
		part.raycast = (ray, hits) => {
			if (shown.visible) find.call(part, ray, hits);
		};
		return part;
	};

	const g = new Group();
	const body = new Group();
	g.add(body);
	// The pad is built with its back on the plane z = 0, its middle on the origin, and the stack
	// toward the front. The card is all of it that casts a shadow: the rest is all but touching
	// what is behind it, and would shadow it in stripes.
	const backer = mesh(new BoxGeometry(w, h, BACK), card, 0, 0, BACK / 2);
	// The sheets that are still bound, as one block: their edges on its sides, and the top one of
	// them on its front. (A box's faces in three.js's order: right, left, top, bottom, front, back.)
	const stack = [edge.across, edge.across, edge.up, edge.up, faces.front, none];
	const block = unhidden(mesh(new BoxGeometry(w, h, 1), stack));
	block.castShadow = false;
	// The compound: over the top edge of the block and the card, and a little way down the front.
	const glue = mesh(new BoxGeometry(w + 0.0016, GLUE.band + GLUE.cap, 1), compound, 0, h / 2 + GLUE.cap - (GLUE.band + GLUE.cap) / 2);
	glue.castShadow = false;
	body.add(backer, block, glue);

	// How far out from its top edge each of a sheet's points is.
	const along = Array.from({ length: STRIPS + 1 }, (_, i) => h * (i / STRIPS) ** 1.4);
	/**
	 * A sheet that is off the pad, or coming off it: a strip of points from its top edge down, left
	 * and right, and a face made on each side of it, the same triangles wound the other way for the
	 * back. Its group's origin is the middle of its top edge. There are only a few of them, used
	 * again and again.
	 */
	const sheets = Array.from({ length: SPARE }, () => {
		const positions = new Float32BufferAttribute(new Float32Array((STRIPS + 1) * 6), 3);
		const uvs: number[] = [];
		const indices: number[][] = [[], []];
		for (const out of along) uvs.push(0, 1 - out / h, 1, 1 - out / h);
		for (let i = 0; i < STRIPS; i++) {
			const p = i * 2;
			indices[0].push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
			indices[1].push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
		}
		const both = indices.map((wound) => {
			const geometry = new BufferGeometry();
			geometry.setIndex(wound);
			geometry.setAttribute('position', positions);
			geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
			return geometry;
		});
		const leaf = new Group();
		const front = unhidden(mesh(both[0], faces.sheet), leaf);
		const back = unhidden(mesh(both[1], unprinted), leaf);
		front.castShadow = back.castShadow = false;
		leaf.add(front, back);
		leaf.visible = false;
		body.add(leaf);
		return {
			leaf,
			front,
			positions,
			both,
			// What it is doing: nothing (it is not shown), lying loose on the pad, being torn off it,
			// or falling. And for how many seconds it has been.
			doing: 'nothing' as 'nothing' | 'lying' | 'tearing' | 'falling',
			t: 0,
			// Whether it was torn off just now: if so it falls as it came off, tipped up from its top
			// edge. One that was lying loose falls as it lay, its top edge curled up this far.
			tipped: false,
			curl: 0,
			// Where it was, and how it was turned, when it began to fall, and how fast it goes to one
			// side (a second) and turns (radians a second) as it does.
			from: new Vector3(),
			turned: 0,
			drift: 0,
			roll: 0
		};
	});
	type Sheet = (typeof sheets)[number];

	/**
	 * Lay a sheet out a strip at a time, each strip heading the way `tip` says it does at the middle
	 * of it (radians up off the plane of the pad, toward the front), on its left edge (-1) and its
	 * right: so the sheet is as long however it is bent. How far forward of its top edge its bottom
	 * edge comes out.
	 */
	const fold = (sheet: Sheet, tip: (out: number, side: number) => number) => {
		let foot = 0;
		// Its left edge, then its right.
		for (let k = 0; k < 2; k++) {
			const side = k ? 1 : -1;
			let y = 0;
			let z = 0;
			for (let i = 0; i <= STRIPS; i++) {
				if (i) {
					const from = along[i - 1];
					const angle = tip((from + along[i]) / 2, side);
					y -= (along[i] - from) * Math.cos(angle);
					z += (along[i] - from) * Math.sin(angle);
				}
				sheet.positions.setXYZ(i * 2 + k, (side * w) / 2, y, z);
			}
			if (!k) foot = z;
		}
		sheet.positions.needsUpdate = true;
		for (const geometry of sheet.both) {
			geometry.computeVertexNormals();
			geometry.computeBoundingBox();
			geometry.computeBoundingSphere();
		}
		return foot;
	};
	const flat = () => 0;
	/** A sheet that is `q` of the way to being torn off. */
	const coming = (q: number) => (out: number, side: number) => {
		// The corner on the right is the one it is torn by, and comes up first.
		const up = Math.min(1, Math.max(0, q * (1 + PEEL.lead) - (side < 0 ? PEEL.lead : 0)));
		const from = h * (1 - up);
		return out > from ? PEEL.tip * (1 - Math.exp(-(out - from) / PEEL.r)) : 0;
	};
	/** A sheet that is free of the pad, tipped up this far from its top edge. */
	const hung = (tip: number) => (out: number) => tip * (1 - Math.exp(-out / PEEL.r));
	/**
	 * A sheet that lies loose, its top edge curled up by `curl`, and tipped up this far as it is
	 * taken away.
	 */
	const curled = (curl: number, tip: number) => (out: number) => tip - curl * Math.exp(-out / LOOSE.over);

	/**
	 * The shape of the shadow under a sheet that lies loose here, as far as that is on the pad: none
	 * of it falls past the pad's edges, where there is nothing near for it to fall on.
	 */
	const over = (where: { x: number; y: number; skew: number }) => {
		const across = w / 2 + SHADE.more;
		const up = h / 2 + SHADE.more;
		let corners = [
			[-across, -up],
			[across, -up],
			[across, up],
			[-across, up]
		].map(([x, y]) => [
			where.x + SHADE.x + x * Math.cos(where.skew) - y * Math.sin(where.skew),
			where.y + SHADE.y + x * Math.sin(where.skew) + y * Math.cos(where.skew)
		]);
		// Cut off along each of the pad's edges in turn.
		for (const [axis, limit] of [
			[0, w / 2],
			[0, -w / 2],
			[1, h / 2],
			[1, -h / 2]
		]) {
			const inside = (p: number[]) => (limit > 0 ? p[axis] <= limit : p[axis] >= limit);
			const kept: number[][] = [];
			corners.forEach((p, n) => {
				const q = corners[(n + 1) % corners.length];
				if (inside(p)) kept.push(p);
				if (inside(p) !== inside(q)) {
					const k = (limit - p[axis]) / (q[axis] - p[axis]);
					kept.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
				}
			});
			corners = kept;
		}
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new Float32BufferAttribute(corners.flatMap(([x, y]) => [x, y, 0]), 3));
		geometry.setIndex(corners.slice(2).flatMap((_, n) => [0, n + 1, n + 2]));
		return geometry;
	};
	/**
	 * The shadow under a sheet that lies loose, which is what shows it to be loose: drawn, since
	 * the sheet is too near what it lies on for the room's lights to cast one. It is no part of
	 * the pad to a press.
	 */
	const shade = (where: { x: number; y: number; skew: number }) => {
		const material = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: SHADE.dark, depthWrite: false });
		const shadow = new Mesh(over(where), material);
		shadow.raycast = () => {};
		shadow.visible = false;
		body.add(shadow);
		return { shadow, material, going: false };
	};
	const shades = { front: shade(LOOSE.front), sheet: shade(LOOSE.sheet) };
	const shaded = [shades.front, shades.sheet];

	// What lies loose on the pad, the top one last. Which sheet is being torn off, if one is: the
	// next cannot be until it is free. Whether a press came while one was, and is still to be acted
	// on. And how far out of the box the pad is.
	let loose: { sheet: Sheet; kind: 'front' | 'sheet' }[] = [];
	let tearing: Sheet | undefined;
	let wanted = false;
	let lifted = 0;

	/** How far forward of the pad's back the front of its stack is, with this many sheets torn off it. */
	const level = (gone = torn) => BACK + (TEARS - gone) * T;
	const spare = () => sheets.find((sheet) => sheet.doing === 'nothing');

	/** Make the pad as thick as the sheets left on it, with the top one of them showing. */
	const dress = () => {
		const bound = TEARS - torn;
		block.visible = bound > 0;
		if (bound) {
			block.scale.z = bound * T;
			block.position.z = BACK + (bound * T) / 2;
			sides.across.repeat.x = sides.up.repeat.y = bound;
			stack[4] = torn ? faces.sheet : faces.front;
		}
		// The compound holds the sheet that is being torn off until it is free.
		const deep = level() + (tearing ? T : 0) + GLUE.lip;
		glue.scale.z = deep - GLUE.from;
		glue.position.z = (GLUE.from + deep) / 2;
		// What is printed as a link is one only where it can be read: on whichever sheet is on top,
		// bound or lying loose, with the pad held up. A sheet in the air has none.
		const read = (face: 'front' | 'sheet') => (lifted === 1 ? print[face].links : undefined);
		block.userData.links = read(torn ? 'sheet' : 'front');
		// With a sheet on top, the front one or a character sheet, the pointer is a hand only over its
		// links (see `plain` in scene.ts): there is a sheet of paper under it, and nothing on that to
		// be pressed.
		const top = loose.length ? loose[loose.length - 1].kind : torn === 0 ? 'front' : torn < TEARS ? 'sheet' : 'card';
		const plain = top !== 'card';
		for (const part of [backer, block, glue]) part.userData.plain = plain;
		for (const sheet of sheets) sheet.leaf.traverse((part) => (part.userData.plain = plain));
		for (const sheet of sheets) {
			sheet.front.userData.links =
				sheet.doing === 'lying' ? read(sheet.front.material === faces.front ? 'front' : 'sheet') : undefined;
		}
	};

	/** Lay a sheet loose on top of the pad, as one that was torn off before the box was last shut. */
	const lie = (sheet: Sheet, kind: 'front' | 'sheet') => {
		const where = LOOSE[kind];
		sheet.front.material = faces[kind];
		body.add(sheet.leaf);
		sheet.curl = where.curl;
		const foot = fold(sheet, curled(sheet.curl, 0));
		// Turned about its own middle, and its curled edge as far forward as that takes.
		sheet.leaf.rotation.set(0, 0, where.skew);
		sheet.leaf.position.set(
			where.x - (Math.sin(where.skew) * h) / 2,
			where.y + (Math.cos(where.skew) * h) / 2,
			level() + where.up - foot
		);
		sheet.leaf.visible = true;
		sheet.doing = 'lying';
		const under = shades[kind];
		under.shadow.position.z = level() + where.up - SHADE.under;
		under.material.opacity = SHADE.dark;
		under.shadow.visible = true;
		under.going = false;
		loose.push({ sheet, kind });
	};

	/** Let a sheet go, from wherever it is: it falls out of the bottom of the window. */
	const drop = (sheet: Sheet, tipped: boolean) => {
		// It is no longer the pad's, and does not go where the pad does.
		g.attach(sheet.leaf);
		sheet.from.copy(sheet.leaf.position);
		sheet.turned = sheet.leaf.rotation.z;
		sheet.tipped = tipped;
		sheet.drift = (Math.random() - 0.5) * 0.3;
		sheet.roll = (0.2 + 0.4 * Math.random()) * (Math.random() < 0.5 ? -1 : 1);
		sheet.doing = 'falling';
		sheet.t = 0;
	};

	/** Start the top sheet coming off the pad. */
	const tear = () => {
		const sheet = spare();
		if (!sheet) return;
		sheet.front.material = torn ? faces.sheet : faces.front;
		body.add(sheet.leaf);
		fold(sheet, flat);
		sheet.leaf.rotation.set(0, 0, 0);
		sheet.leaf.position.set(0, h / 2, level());
		sheet.leaf.visible = true;
		sheet.doing = 'tearing';
		sheet.t = 0;
		tearing = sheet;
		// It is counted as gone from here: what is under it is the top of the pad.
		torn++;
		dress();
	};

	/**
	 * Put the pad as it is when its box is opened: nothing in the air, and whatever has been torn
	 * off lying loose on top of it, to be got past first. That is the front sheet, if it has gone,
	 * and under it a character sheet as well, if every one of those has.
	 */
	const stock = () => {
		for (const sheet of sheets) {
			sheet.doing = 'nothing';
			sheet.leaf.visible = false;
			// Flat on the pad again, wherever it had fallen to.
			body.add(sheet.leaf);
			fold(sheet, flat);
			sheet.leaf.rotation.set(0, 0, 0);
			sheet.leaf.position.set(0, h / 2, level(TEARS - 1));
		}
		for (const under of shaded) under.shadow.visible = under.going = false;
		loose = [];
		tearing = undefined;
		wanted = false;
		if (torn === TEARS) lie(sheets[1], 'sheet');
		if (torn) lie(sheets[0], 'front');
		dress();
	};

	/**
	 * What a press on any part of the pad does, once it is held up. Whatever lies loose on it is let
	 * go, the top one first. With nothing loose, the top sheet is torn off; pressed while one is
	 * still coming off, it tears the next when that is free. And with no sheet left, a press on the
	 * card has the pad put away (see padDone), unless the last of them is still falling.
	 */
	const press: Press = () => {
		if (lifted < 1) return false;
		const top = loose.pop();
		if (top) {
			shades[top.kind].going = true;
			drop(top.sheet, false);
			dress();
		} else if (torn < TEARS) {
			if (tearing || !spare()) wanted = true;
			else tear();
		} else if (sheets.every((sheet) => sheet.doing === 'nothing')) finished = true;
		return true;
	};
	for (const part of [backer, block, glue]) part.userData.press = press;
	for (const sheet of sheets) sheet.leaf.traverse((part) => (part.userData.press = press));

	// Lying in the box it faces up. Held, its middle is where the scene takes the middle of all of
	// it to be, which it found as the pad lay.
	const lying = { turned: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), at: new Vector3() };
	const facing = { turned: new Quaternion(), at: new Vector3() };
	const RISE = 0.3;
	/**
	 * Put the pad where it is `e` of the way from the box to being read. That is how far the scene
	 * has brought it, which starts slowly; in the time that takes, it comes straight up out of the
	 * tray, as it lay. Then it turns to face out, coming down to where the scene brings in front of
	 * the camera.
	 */
	const lay = (e: number) => {
		// How far through the time it takes, which is what the scene eases to get `e`.
		const t = e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2;
		const up = smooth(0, 0.4, t);
		const round = smooth(0.26, 0.92, t);
		body.quaternion.slerpQuaternions(lying.turned, facing.turned, round);
		body.position.lerpVectors(lying.at, facing.at, round);
		body.position.y += RISE * up * (1 - round);
		for (const material of lit) material.emissiveIntensity = 0.8 * round;
	};
	stock();
	lay(0);
	new Box3().setFromObject(g).getCenter(facing.at);
	restock = stock;

	const works: Works = {
		start: () => {},
		// The scene puts everything back where it is kept, and moves nothing on to get it there: so
		// whatever is in the air is done with here, and the pad is as it is in its box.
		stop: () => {
			finished = false;
			stock();
		},
		dim: () => {},
		lifted: (share) => {
			if (share === lifted) return;
			// On its way back to the box, nothing more is asked of it.
			if (share < lifted) wanted = finished = false;
			const read = (share === 1) !== (lifted === 1);
			lay(share);
			lifted = share;
			if (read) dress();
		},
		tick: (dt) => {
			let moving = false;
			const step = lifted < 1 ? dt * HURRY : dt;
			for (const sheet of sheets) {
				if (sheet.doing === 'tearing') {
					sheet.t = Math.min(PEEL.takes, sheet.t + step);
					fold(sheet, coming(smooth(0, 1, sheet.t / PEEL.takes)));
					if (sheet.t === PEEL.takes) {
						tearing = undefined;
						drop(sheet, true);
						dress();
					}
					moving = true;
				} else if (sheet.doing === 'falling') {
					sheet.t += step;
					const fallen = FALL.from * sheet.t + (FALL.faster * sheet.t * sheet.t) / 2;
					const settled = smooth(0, 0.5, sheet.t);
					sheet.leaf.position.set(
						sheet.from.x + sheet.drift * sheet.t,
						sheet.from.y - fallen,
						sheet.from.z + FALL.nearer * settled
					);
					sheet.leaf.rotation.z = sheet.turned + sheet.roll * sheet.t;
					fold(sheet, sheet.tipped ? hung(PEEL.tip * (1 - FALL.flatter * settled)) : curled(sheet.curl, 0.3 * settled));
					if (fallen >= FALL.far) {
						sheet.doing = 'nothing';
						sheet.leaf.visible = false;
					}
					moving = true;
				}
			}
			for (const under of shaded) {
				if (!under.going) continue;
				under.material.opacity = Math.max(0, under.material.opacity - (SHADE.dark * step) / SHADE.goes);
				if (!under.material.opacity) under.shadow.visible = under.going = false;
				moving = true;
			}
			// A press that came while a sheet was coming off is acted on once that one is free, if
			// there is still a sheet to tear.
			if (wanted && !tearing && spare()) {
				wanted = false;
				if (lifted === 1 && torn < TEARS) tear();
			}
			return moving || wanted;
		}
	};
	g.userData.works = works;
	return g;
}
