// The inks, faces and small drawings the pad's front sheet is printed with (see ../explainer.ts),
// which its diagrams (the other files here) are drawn with too.

import type { Link } from '../../types.ts';

export const W = 1200;
export const H = 1680;
export const EDGE = 60; // the margin either side
export const WIDE = W - 2 * EDGE;

export const PAPER = '#f1efe9';
export const INK = '#070708';
export const SOFT = '#2a2a2e'; // the ink of what is read second
export const GREY = '#b4b3af'; // the lines that only divide, and the fills of the small drawings
export const CARD = '#fbfaf6'; // a slot with something in it
// The one colour, which is only for the stickers and for what is a link: what is pressed on the
// site is drawn in ink, because on the sheet it is not pressed.
export const RED = '#d42a1e';

// The pad's two faces, by the names loadPad gives them (see pad.ts), and the one the site sets its
// name in, which the box's lettering has fetched (see loadGame in mothersheet.ts).
export const SANS = `'Pad Manrope', system-ui, sans-serif`;
export const MONO = `'Pad Martian', ui-monospace, monospace`;
export const DISPLAY = `Monoton, system-ui, sans-serif`;
export const sans = (px: number, weight = 500) => `${weight} ${px}px ${SANS}`;
export const mono = (px: number, weight = 700) => `${weight} ${px}px ${MONO}`;

export type Context = CanvasRenderingContext2D;

/** Type in one face, with its letters this far apart. */
export function type(c: Context, font: string, tracking = 0, align: CanvasTextAlign = 'left') {
	c.font = font;
	c.letterSpacing = `${tracking}px`;
	c.textAlign = align;
}

/** `text` on the baseline `y`: how wide it came out. */
export function set(c: Context, text: string, x: number, y: number, color: string) {
	c.fillStyle = color;
	c.fillText(text, x, y);
	return c.measureText(text).width;
}

/** Words in one weight and ink, or a drawing this wide, which is drawn from its left edge `x`. */
export type Piece = { text: string; weight?: number; ink?: string } | { wide: number; draw: (x: number) => void };

/** How wide these come out in a line, at the size of the page's text. */
export function wideOf(c: Context, pieces: Piece[]) {
	return pieces.reduce((sum, piece) => {
		if (!('text' in piece)) return sum + piece.wide;
		type(c, sans(34, piece.weight ?? 500));
		return sum + c.measureText(piece.text).width;
	}, 0);
}

/** These in a line from `x`, on the baseline `y`: where it ends. */
export function run(c: Context, pieces: Piece[], x: number, y: number) {
	for (const piece of pieces) {
		if (!('text' in piece)) {
			piece.draw(x);
			x += piece.wide;
			continue;
		}
		type(c, sans(34, piece.weight ?? 500));
		x += set(c, piece.text, x, y, piece.ink ?? INK);
	}
	return x;
}

/**
 * The size at which `text` is no wider than `width`, and no larger than `most`. Nothing on the
 * page may be set smaller than `least`: it is said if something would have to be.
 */
export function fitted(c: Context, text: string, font: (px: number) => string, width: number, most: number, least: number) {
	type(c, font(100));
	const size = Math.min(most, (100 * width) / c.measureText(text).width);
	if (size < least && import.meta.env.DEV) console.warn(`explainer: "${text}" has to be ${size.toFixed(1)}px to fit`);
	return Math.max(least, size);
}

/** The path of a rectangle with its corners rounded. */
export function round(c: Context, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.moveTo(x + r, y);
	c.arcTo(x + w, y, x + w, y + h, r);
	c.arcTo(x + w, y + h, x, y + h, r);
	c.arcTo(x, y + h, x, y, r);
	c.arcTo(x, y, x + w, y, r);
	c.closePath();
}

/** An arrow pointing up and to the right, as on a link that goes somewhere else: `s` across. */
export function away(c: Context, x: number, y: number, s: number, color: string) {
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
export function linked(href: string, x: number, y: number, w: number, h: number): Link {
	return { href, u: [x / W, (x + w) / W], v: [1 - (y + h) / H, 1 - y / H] };
}

// The small drawings, each `s` across with its middle at (x, y).

// The site's edit icon, which is Lucide's "square-pen" (ISC licence): a square open at its top
// right, and a pencil into it. Its paths are on a grid 24 across. The site draws them 2 wide; here
// they are a little heavier, to hold up at the distance the sheet is read. (They are made when first
// drawn: there is no Path2D where the page is prerendered.)
const PEN = [
	'M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7',
	'M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z'
];
let pen: Path2D[] | undefined;

/** What a mode is known by, on a patch of paper and in ink: a triangle for play, the site's pen for edit. */
export function badge(c: Context, x: number, y: number, s: number, edit: boolean) {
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
	// As big as the triangle is tall, about the patch's middle.
	const scale = (s * 0.72) / 24;
	c.save();
	c.translate(x - 12 * scale, y - 12 * scale);
	c.scale(scale, scale);
	c.strokeStyle = INK;
	c.lineWidth = 2.4;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	c.setLineDash([]);
	pen ??= PEN.map((d) => new Path2D(d));
	for (const path of pen) c.stroke(path);
	c.restore();
}

/** The site's lightning bolt, which fires a weapon: `s` tall, its middle at (x, y). */
export function bolt(c: Context, x: number, y: number, s: number, color: string) {
	c.beginPath();
	for (const [px, py] of [[0.16, -0.5], [-0.3, 0.09], [-0.03, 0.09], [-0.16, 0.5], [0.3, -0.09], [0.03, -0.09]]) {
		c.lineTo(x + px * s, y + py * s);
	}
	c.closePath();
	c.fillStyle = color;
	c.fill();
}

/** The site's up arrows, one over the other, which reload a weapon. */
export function chevrons(c: Context, x: number, y: number, s: number, color: string) {
	c.strokeStyle = color;
	c.lineWidth = s * 0.18;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	c.setLineDash([]);
	c.beginPath();
	for (const dy of [-0.03, 0.3]) {
		c.moveTo(x - s * 0.27, y + dy * s);
		c.lineTo(x, y + (dy - 0.27) * s);
		c.lineTo(x + s * 0.27, y + dy * s);
	}
	c.stroke();
	c.lineCap = 'butt';
	c.lineJoin = 'miter';
}

/** The path of the shield the site has for armor. */
export function shieldPath(c: Context, x: number, y: number, s: number) {
	c.beginPath();
	c.moveTo(x - s * 0.42, y - s * 0.5);
	c.lineTo(x + s * 0.42, y - s * 0.5);
	c.lineTo(x + s * 0.42, y - s * 0.02);
	c.quadraticCurveTo(x + s * 0.4, y + s * 0.34, x, y + s * 0.52);
	c.quadraticCurveTo(x - s * 0.4, y + s * 0.34, x - s * 0.42, y - s * 0.02);
	c.closePath();
}

/** That shield, in this fill and outlined in this ink. */
export function shield(c: Context, x: number, y: number, s: number, fill: string, outline = INK) {
	shieldPath(c, x, y, s);
	c.fillStyle = fill;
	c.fill();
	c.strokeStyle = outline;
	c.lineWidth = 4;
	c.lineJoin = 'round';
	c.setLineDash([]);
	c.stroke();
	c.lineJoin = 'miter';
}

/** A crack down a shield of that size, from its top edge to its side: nothing of it is outside the shield. */
export function crack(c: Context, x: number, y: number, s: number) {
	c.save();
	shieldPath(c, x, y, s);
	c.clip();
	c.strokeStyle = INK;
	c.lineWidth = 4;
	c.lineJoin = 'miter';
	c.setLineDash([]);
	c.beginPath();
	for (const [px, py] of [[0.17, -0.5], [0.07, -0.22], [0.26, -0.07], [0.11, 0.15], [0.25, 0.35]]) {
		c.lineTo(x + px * s, y + py * s);
	}
	c.stroke();
	c.restore();
}

/** Armor whole, as a shield `s` across with its middle at (x, y) and its rating on it. */
export function whole(c: Context, x: number, y: number, s: number, rating: number) {
	shield(c, x, y, s, INK);
	type(c, sans(s / 2, 800), 0, 'center');
	set(c, String(rating), x, y + s * 0.15, PAPER);
	c.textAlign = 'left';
}

/** Armor broken: the shield cracked, with its rating beside the crack. */
export function broken(c: Context, x: number, y: number, s: number, rating: number) {
	shield(c, x, y, s, PAPER);
	crack(c, x, y, s);
	type(c, sans(s / 2, 800), 0, 'center');
	set(c, String(rating), x - s * 0.15, y + s * 0.15, INK);
	c.textAlign = 'left';
}

/**
 * An arrow in ink along these points, with its head at the last of them. The line stops inside
 * the head, so the head's point is as sharp as it is drawn.
 */
export function arrow(c: Context, ...points: [number, number][]) {
	const [[fx, fy], [tx, ty]] = points.slice(-2);
	const a = Math.atan2(ty - fy, tx - fx);
	const [ax, ay] = [Math.cos(a), Math.sin(a)];
	const [long, half] = [18, 9];
	c.strokeStyle = c.fillStyle = INK;
	c.lineWidth = 4;
	c.lineCap = 'butt';
	c.lineJoin = 'miter';
	c.setLineDash([]);
	c.beginPath();
	for (const [x, y] of points.slice(0, -1)) c.lineTo(x, y);
	c.lineTo(tx - ax * 12, ty - ay * 12);
	c.stroke();
	c.beginPath();
	c.moveTo(tx, ty);
	c.lineTo(tx - ax * long - ay * half, ty - ay * long + ax * half);
	c.lineTo(tx - ax * long + ay * half, ty - ay * long - ax * half);
	c.closePath();
	c.fill();
}

// A shot and a reload are two things, and are drawn as two: a round, which a gun has room for a
// number of, and a box of ammo, which is only counted.
export const ROUND = { w: 28, h: 60, gap: 10 };
export const BOX = { s: 46, gap: 8 };

/** One shot of a gun's, from its left edge `x` and its top `y`: black if it is left, hollow if it is spent. */
export function shot(c: Context, x: number, y: number, spent: boolean) {
	const inset = spent ? 2 : 0;
	const r = ROUND.w / 2 - inset;
	c.beginPath();
	c.moveTo(x + inset, y + ROUND.h - inset);
	c.lineTo(x + inset, y + ROUND.w / 2);
	c.arc(x + ROUND.w / 2, y + ROUND.w / 2, r, Math.PI, 0);
	c.lineTo(x + ROUND.w - inset, y + ROUND.h - inset);
	c.closePath();
	c.fillStyle = spent ? CARD : INK;
	c.fill();
	if (!spent) return;
	c.strokeStyle = INK;
	c.lineWidth = 4;
	c.lineJoin = 'miter';
	c.setLineDash([]);
	c.stroke();
}

/** A gun's shots in a row about the middle (x, y), those left first. */
export function shots(c: Context, x: number, y: number, left: number, holds: number) {
	const half = (holds * ROUND.w + (holds - 1) * ROUND.gap) / 2;
	for (let n = 0; n < holds; n++) shot(c, x - half + n * (ROUND.w + ROUND.gap), y - ROUND.h / 2, n >= left);
}

/** One reload: a box of ammo with its lid on, from its left edge `x` and its top `y`. */
export function box(c: Context, x: number, y: number) {
	round(c, x, y, BOX.s, BOX.s, 5);
	c.fillStyle = INK;
	c.fill();
	c.fillStyle = CARD;
	c.fillRect(x, y + 13, BOX.s, 3);
}

/** This many boxes in a row about the middle (x, y). */
export function boxes(c: Context, x: number, y: number, count: number) {
	const half = (count * BOX.s + (count - 1) * BOX.gap) / 2;
	for (let n = 0; n < count; n++) box(c, x - half + n * (BOX.s + BOX.gap), y - BOX.s / 2);
}

/** A rectangle of the page, in px. */
export type Box = { x: number; y: number; w: number; h: number };

// The four diagrams, which are all the same size, two by two: how far apart they are, how wide
// each is, and where the last of them ends, which is a little above the rest of the page. How far
// down the first starts, and so how tall they are, depends on how much the modes over them say.
export const GRID = { gap: 24, w: (WIDE - 24) / 2, foot: 1238 };

/** Where on the page the diagram in this row and column is, when the first of them starts at `top`. */
export function cell(row: number, column: number, top: number): Box {
	const h = (GRID.foot - top - GRID.gap) / 2;
	return { x: EDGE + column * (GRID.w + GRID.gap), y: top + row * (h + GRID.gap), w: GRID.w, h };
}

// Inside a diagram: how far in from its sides what is drawn keeps, and how far down from its top,
// which is where its name is, over a dotted line.
export const INSIDE = { side: 24, top: 72, foot: 20 };

/**
 * One diagram's frame, lighter than the paper and ruled round in ink, with its name across its top
 * in ink and a dotted line under it across the frame: no bar, so that only the modes have the black bars and the two
 * are not taken for one kind of thing. What is left inside it is for the drawing.
 */
export function frame(c: Context, box: Box, name: string): Box {
	c.fillStyle = CARD;
	round(c, box.x, box.y, box.w, box.h, 28);
	c.fill();
	c.strokeStyle = INK;
	c.lineWidth = 3;
	c.setLineDash([]);
	round(c, box.x + 1.5, box.y + 1.5, box.w - 3, box.h - 3, 26.5);
	c.stroke();
	const said = name.toUpperCase();
	const size = fitted(c, said, (px) => sans(px, 800), box.w - 2 * INSIDE.side, 34, 30);
	type(c, sans(size, 800), 0, 'center');
	set(c, said, box.x + box.w / 2, box.y + 44, INK);
	// The dotted line across the whole frame, from one side of it to the other.
	c.strokeStyle = INK;
	c.lineWidth = 4;
	c.lineCap = 'round';
	c.setLineDash([0, 11]);
	c.beginPath();
	c.moveTo(box.x + 10, box.y + 58);
	c.lineTo(box.x + box.w - 10, box.y + 58);
	c.stroke();
	c.setLineDash([]);
	c.lineCap = 'butt';
	c.textAlign = 'left';
	return {
		x: box.x + INSIDE.side,
		y: box.y + INSIDE.top,
		w: box.w - 2 * INSIDE.side,
		h: box.h - INSIDE.top - INSIDE.foot
	};
}
