// What is carried, and where else it can be: broken armor in a box for what is carried, and the same
// armor in a box for the storage locker, with an arrow each way between the two. It is drawn broken
// in both, the same, because the locker keeps it as it was. Each box has its name across its top,
// ruled off as the diagrams' bars are but not filled in, and a note at its foot of how much it holds.
import {
	arrow,
	broken,
	fitted,
	round,
	sans,
	set,
	type,
	INK,
	PAPER,
	SOFT,
	type Box,
	type Context
} from './ink.ts';
import type sheet from './copy.json';

// Its words are kept with the rest of the sheet's, in copy.json.
export type Copy = (typeof sheet)['diagrams']['locker'];

const PAD = 10; // between a box's side and what is widest in it
const BETWEEN = 76; // the least room between the boxes, for the arrows
const CLEAR = 10; // between an arrow's end and a box
const S = 64; // the shield
const HEAD = 46; // how tall the band with a box's name in it is
const NOTE = 30; // the size of a note, and how far apart its lines are

/** `text` broken into lines no wider than `width`, in the face set now. */
function lines(c: Context, text: string, width: number) {
	const out: string[] = [];
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const last = out.length - 1;
		if (last >= 0 && c.measureText(`${out[last]} ${word}`).width <= width) out[last] += ` ${word}`;
		else out.push(word);
	}
	return out;
}

export function draw(c: Context, inside: Box, copy: Copy) {
	const names = [copy.equipment, copy.locker].map((name) => name.toUpperCase());
	const notes = copy.notes.slice(0, 2);
	const face = (px: number) => sans(px, 800);
	const note = sans(NOTE, 500);

	// The boxes both as wide as the widest of their names, the shield, and the longest word of their
	// notes needs, and as wide as there is room for beside the arrows.
	const needs = names.map((name, nth) => {
		type(c, face(30));
		const named = c.measureText(name).width;
		type(c, note);
		const longest = Math.max(0, ...(notes[nth] ?? '').split(/\s+/).map((word) => c.measureText(word).width));
		return Math.max(named, S, longest) + 2 * PAD;
	});
	const wide = Math.max(...needs, (inside.w - BETWEEN) / 2);
	const wides = [wide, wide];
	const boxes = [inside.x, inside.x + inside.w - wides[1]];
	if (boxes[1] - boxes[0] - wides[0] < BETWEEN - 1 && import.meta.env.DEV)
		console.warn(`explainer: "${copy.equipment}" and "${copy.locker}" leave no room for the arrows`);

	const top = inside.y;
	const foot = inside.y + inside.h;
	type(c, note);
	const said = boxes.map((_, nth) => lines(c, notes[nth] ?? '', wides[nth] - 2 * PAD));
	const most = Math.max(...said.map((each) => each.length));
	// The notes' last baselines are on one line, a little up from the boxes' foot; the shields are
	// middled between the band and the first line of the longer note.
	const last = foot - 14;
	const noted = last - (most - 1) * (NOTE + 2) - NOTE * 0.74;
	const middle = (top + HEAD + noted) / 2;

	boxes.forEach((x, nth) => {
		const w = wides[nth];
		const at = x + w / 2;
		round(c, x + 1.5, top + 1.5, w - 3, foot - top - 3, 10);
		c.fillStyle = PAPER;
		c.fill();
		c.strokeStyle = INK;
		c.lineWidth = 3;
		c.setLineDash([]);
		c.stroke();
		c.fillStyle = INK;
		c.fillRect(x, top + HEAD - 1.5, w, 3);

		const size = fitted(c, names[nth], face, w - 2 * PAD, 34, 30);
		type(c, face(size), 0, 'center');
		set(c, names[nth], at, top + HEAD / 2 + size * 0.36, INK);

		broken(c, at, middle, S, copy.rating);

		type(c, note, 0, 'center');
		const mine = said[nth];
		mine.forEach((line, row) => set(c, line, at, last - (mine.length - 1 - row) * (NOTE + 2), SOFT));
	});
	c.textAlign = 'left';

	// The armor goes into the locker along the upper arrow, and comes back out along the lower one.
	const from = boxes[0] + wides[0] + CLEAR;
	const to = boxes[1] - CLEAR;
	arrow(c, [from, middle - 20], [to, middle - 20]);
	arrow(c, [to, middle + 20], [from, middle + 20]);
}
