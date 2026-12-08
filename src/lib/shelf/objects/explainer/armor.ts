// Armor, which is worn and not carried: its shield whole, broken on a hit and repaired, with its
// rating on each. Broken, the shield is drawn cracked, which is not how the site shows it: the site
// only empties it.
import {
	arrow,
	whole,
	broken,
	fitted,
	type Box,
	type Context,
	type,
	set,
	sans,
	INK
} from './ink.ts';
import type sheet from './copy.json';

// Its words are kept with the rest of the sheet's, in copy.json.
export type Copy = (typeof sheet)['diagrams']['armor'];

const S = 72; // the shields: smaller than the sheet's others, for there are two rows of them
const SIDE = S * 0.42 + 2; // from a shield's middle to its side, outline and all
const APART = 230; // between the middles of the two shields in a row
const CLEAR = 12; // between an arrow's end and a shield

/** What is pressed, centred on `x` with its baseline at `y` and no wider than `room`. */
function pressed(c: Context, words: string, x: number, y: number, room: number) {
	const px = fitted(c, words, (px) => sans(px, 700), room, 34, 30);
	type(c, sans(px, 700), 0, 'center');
	set(c, words, x, y, INK);
	c.textAlign = 'left';
}

/**
 * Two rows: the armor whole, and broken by a hit; and the armor broken, and whole again when it is
 * repaired. Each row is its shields with an arrow between them and what is pressed over it.
 */
export function draw(c: Context, inside: Box, copy: Copy) {
	const left = inside.x + (inside.w - APART) / 2;
	const right = left + APART;
	const between = inside.h / 4; // a row's middle from the inside's top or foot
	const rows = [inside.y + between + 4, inside.y + inside.h - between + 4];
	const room = APART - 2 * (SIDE + CLEAR);

	rows.forEach((line, nth) => {
		arrow(c, [left + SIDE + CLEAR, line], [right - SIDE - CLEAR, line]);
		if (nth === 0) {
			whole(c, left, line, S, copy.rating);
			broken(c, right, line, S, copy.broken);
		} else {
			broken(c, left, line, S, copy.broken);
			whole(c, right, line, S, copy.rating);
		}
		pressed(c, nth === 0 ? copy.hit : copy.repair, (left + right) / 2, line - 16, room);
	});
}
