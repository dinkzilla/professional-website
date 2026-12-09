// What is carried, and where else it can be: a box for what is carried and a box for the storage
// locker, with an arrow each way between the two. Both hold the same thing, a stack of white pills,
// one to an item, because what is carried and what is stored are the same items. What is carried
// has its pills numbered; the locker's fade away down it, the last with an ellipsis in it, as if
// they did not end. Each box has its name across its top, ruled off,
// and a note at its foot of how much it holds.
import { arrow, fitted, round, sans, set, type, INK, PAPER, SOFT, type Box, type Context } from './ink.ts';
import type sheet from './copy.json';

// Its words are kept with the rest of the sheet's, in copy.json.
export type Copy = (typeof sheet)['diagrams']['locker'];

const PAD = 10; // between a box's side and what is widest in it
const BETWEEN = 76; // the least room between the boxes, for the arrows
const CLEAR = 10; // between an arrow's end and a box
const HEAD = 46; // how tall the band with a box's name in it is
const NOTE = 30; // the most a note is set at: both are set smaller, the same, if one is too long
const ROWS = 3; // the pills in each stack
const PILL = 0.86; // how tall a pill is, of the room each has down the stack
const WHITE = '#ffffff';

/** A white pill ruled round in ink, `wide` across and `tall` down from its top left (x, y). */
function pill(c: Context, x: number, y: number, wide: number, tall: number) {
	round(c, x + 1.5, y + 1.5, wide - 3, tall - 3, (tall - 3) / 2);
	c.fillStyle = WHITE;
	c.fill();
	c.strokeStyle = INK;
	c.lineWidth = 3;
	c.setLineDash([]);
	c.stroke();
}

export function draw(c: Context, inside: Box, copy: Copy) {
	const names = [copy.equipment, copy.locker].map((name) => name.toUpperCase());
	const notes = copy.notes.slice(0, 2);
	const face = (px: number) => sans(px, 800);
	const sized = (px: number) => sans(px, 500);

	// The boxes both as wide as the wider of their names needs, and as wide as there is room for
	// beside the arrows.
	type(c, face(30));
	const needs = names.map((name) => c.measureText(name).width + 2 * PAD);
	const wide = Math.max(...needs, (inside.w - BETWEEN) / 2);
	const boxes = [inside.x, inside.x + inside.w - wide];
	if (boxes[1] - boxes[0] - wide < BETWEEN - 1 && import.meta.env.DEV)
		console.warn(`explainer: "${copy.equipment}" and "${copy.locker}" leave no room for the arrows`);

	const top = inside.y;
	const foot = inside.y + inside.h;
	// Each note on one line, both at the size the longer fits at, so the pills have the room a
	// second line would take.
	const small = Math.min(...notes.map((each) => fitted(c, each, sized, wide - 2 * PAD, NOTE, 12)));
	const note = sized(small);
	// The notes' baselines are on one line, a little up from the boxes' foot; the stacks fill the
	// room between the band and the notes, one pill to a row, and the arrows are middled on them.
	const last = foot - 14;
	const noted = last - small * 0.74;
	const room = { top: top + HEAD + 6, foot: noted - 6 };
	const pitch = (room.foot - room.top) / ROWS;
	const tall = pitch * PILL;
	const across = wide - 2 * PAD - 8;
	const middle = (room.top + room.foot) / 2;
	const size = Math.min(30, Math.round(tall * 0.75));

	boxes.forEach((x, nth) => {
		const at = x + wide / 2;
		round(c, x + 1.5, top + 1.5, wide - 3, foot - top - 3, 10);
		c.fillStyle = PAPER;
		c.fill();
		c.strokeStyle = INK;
		c.lineWidth = 3;
		c.setLineDash([]);
		c.stroke();
		c.fillStyle = INK;
		c.fillRect(x, top + HEAD - 1.5, wide, 3);

		const named = fitted(c, names[nth], face, wide - 2 * PAD, 34, 30);
		type(c, face(named), 0, 'center');
		set(c, names[nth], at, top + HEAD / 2 + named * 0.36, INK);

		type(c, face(size), 0, 'center');
		for (let row = 0; row < ROWS; row++) {
			const y = room.top + row * pitch + (pitch - tall) / 2;
			// The locker's go from all there to faint, and the last has an ellipsis in it, three dots
			// fainter than ink but plainer than their pill, to say there are more; what is carried is
			// numbered.
			c.globalAlpha = nth ? 1 - (0.7 * row) / (ROWS - 1) : 1;
			pill(c, at - across / 2, y, across, tall);
			if (!nth) set(c, String(row + 1), at, y + tall / 2 + size * 0.36, INK);
			else if (row === ROWS - 1) {
				c.globalAlpha = 0.6;
				c.fillStyle = INK;
				const [dot, apart] = [tall * 0.1, tall * 0.42];
				for (const step of [-1, 0, 1]) {
					c.beginPath();
					c.arc(at + step * apart, y + tall / 2, dot, 0, Math.PI * 2);
					c.fill();
				}
			}
		}
		c.globalAlpha = 1;

		type(c, note, 0, 'center');
		if (notes[nth]) set(c, notes[nth], at, last, SOFT);
	});
	c.textAlign = 'left';

	// Items go into the locker along the upper arrow, and come back out along the lower one.
	const from = boxes[0] + wide + CLEAR;
	const to = boxes[1] - CLEAR;
	arrow(c, [from, middle - 20], [to, middle - 20]);
	arrow(c, [to, middle + 20], [from, middle + 20]);
}
