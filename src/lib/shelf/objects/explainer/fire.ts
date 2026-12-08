// Firing weapons: the gun as it is loaded, and after each time it is fired, with an arrow from each
// to the next and what is pressed for it over the arrow. Each fire spends one shot.
import {
	arrow,
	bolt,
	fitted,
	shots,
	type,
	set,
	sans,
	ROUND,
	INK,
	type Box,
	type Context
} from './ink.ts';
import type sheet from './copy.json';

// Its words are kept with the rest of the sheet's, in copy.json.
export type Copy = (typeof sheet)['diagrams']['fire'];

export function draw(c: Context, inside: Box, copy: Copy) {
	const states = copy.shots.slice(0, 3);
	const count = (left: number) => `${left} ${copy.of} ${copy.holds}`;
	const pair = (copy.holds * ROUND.w + (copy.holds - 1) * ROUND.gap) / 2; // from the shots' middle to their side
	const clear = 8; // between an arrow's end and the shots it leaves or reaches
	const bolted = 32; // how wide the bolt is, with the room after it

	// Where each state's middle is: the first and last as far out as their captions let them, and
	// any between them halfway.
	type(c, sans(34, 700));
	const widest = Math.max(...states.map((left) => c.measureText(count(left)).width));
	const end = Math.max(widest, 2 * pair) / 2; // as near the inside's sides as they can be
	const step = states.length > 1 ? (inside.w - 2 * end) / (states.length - 1) : 0;
	const at = states.map((_, nth) => inside.x + end + nth * step);

	// The line of the shots and arrows, with what is pressed over it and the counts under it; the
	// whole of that is middled in the inside.
	const line = inside.y + inside.h / 2 - 2;
	const pressed = line - 46;
	const counted = line + 70;

	for (let nth = 1; nth < states.length; nth++) {
		const [from, to] = [at[nth - 1] + pair + clear, at[nth] - pair - clear];
		arrow(c, [from, line], [to, line]);

		// The bolt and the button's word, middled over the arrow; smaller if the word is
		// too wide for the room between the arrows' middles.
		const size = fitted(c, copy.fire, (px) => sans(px, 700), step - 24 - bolted, 34, 30);
		type(c, sans(size, 700));
		const wide = bolted + c.measureText(copy.fire).width;
		const x = (from + to) / 2 - wide / 2;
		bolt(c, x + 10, pressed - 12, 34, INK);
		set(c, copy.fire, x + bolted, pressed, INK);
	}

	states.forEach((left, nth) => {
		shots(c, at[nth], line, left, copy.holds);
		const size = fitted(c, count(left), (px) => sans(px, 700), 2 * end - 20, 34, 30);
		type(c, sans(size, 700), 0, 'center');
		set(c, count(left), at[nth], counted, INK);
	});
	c.textAlign = 'left';
}
