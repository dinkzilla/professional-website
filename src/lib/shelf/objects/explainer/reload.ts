// Reloading: a gun with none of its shots left and some ammo, the reload pressed, and the gun full
// with one box of the ammo gone. Each state is a column, the gun's shots over the ammo's boxes, each
// counted under it in words; the box the reload used is left in its place as an outline, as a spent
// shot is, so the two columns can be counted against each other.
import {
	arrow,
	shots,
	box,
	chevrons,
	fitted,
	round,
	type Box,
	type Context,
	type,
	set,
	sans,
	INK,
	GREY,
	ROUND,
	BOX
} from './ink.ts';
import type sheet from './copy.json';

// The gun holds `holds` shots and has `left` of them before it is reloaded; there are `ammo` boxes
// of ammo before. A reload fills the gun and uses one box, so what comes after is not written here.
// In the counts, {left}, {holds} and {count} are where the numbers go.
// Its words are kept with the rest of the sheet's, in copy.json.
export type Copy = (typeof sheet)['diagrams']['reload'];

/** This many boxes in a row about the middle (x, y), of which the last `gone` are only outlined. */
function ammo(c: Context, x: number, y: number, count: number, gone: number) {
	const half = (count * BOX.s + (count - 1) * BOX.gap) / 2;
	for (let n = 0; n < count; n++) {
		const at = x - half + n * (BOX.s + BOX.gap);
		if (n < count - gone) {
			box(c, at, y - BOX.s / 2);
			continue;
		}
		c.save();
		round(c, at + 2, y - BOX.s / 2 + 2, BOX.s - 4, BOX.s - 4, 4);
		c.strokeStyle = GREY;
		c.lineWidth = 3;
		c.setLineDash([7, 5]);
		c.stroke();
		c.restore();
	}
}

export function draw(c: Context, inside: Box, copy: Copy) {
	const { holds, left } = copy;
	const states = [
		{ left, count: copy.ammo, gone: 0 },
		{ left: holds, count: copy.ammo, gone: 1 }
	];
	if (import.meta.env.DEV) {
		if (!(left < holds)) console.warn('explainer: a full gun cannot be reloaded');
		if (copy.ammo < 1) console.warn('explainer: a reload needs ammo');
	}
	const gunSaid = (n: number) => copy.gun.replace('{left}', String(n)).replace('{holds}', String(holds));
	const boxSaid = (n: number) => copy.boxes.replace('{count}', String(n));

	// How wide a column is, down to the foot of the gun's count: its widest drawing or words. The
	// arrow runs between the columns at that height, and what is pressed over it; when the two are
	// too long for each other the column gives way first, down to its words at 30px, then what is
	// pressed is set smaller over its arrow.
	const clear = 16; // between an arrow's end and the column it leaves or reaches
	const mark = 42; // how wide the chevrons are, with the space after them
	const counts = states.map((s) => gunSaid(s.left));
	const carried = states.map((s) => boxSaid(s.count - s.gone));
	type(c, sans(34, 700));
	const widest = (said: string[]) => said.reduce((a, b) => (c.measureText(a).width >= c.measureText(b).width ? a : b));
	const [count, carry] = [widest(counts), widest(carried)];
	const most = c.measureText(count).width;
	const label = mark + c.measureText(copy.reload).width;
	const drawn = Math.max(holds * ROUND.w + (holds - 1) * ROUND.gap, copy.ammo * BOX.s + (copy.ammo - 1) * BOX.gap);
	const least = (c.measureText(carry).width * 30) / 34; // the ammo's count at its smallest
	const room = (inside.w - label - 2 * clear) / 2;
	const column = Math.min(Math.max(most, drawn), Math.max(room, drawn, (most * 30) / 34));
	const size = fitted(c, count, (px) => sans(px, 700), column, 34, 30);

	// The columns stand in from the sides by a quarter of the room left over, or further if the
	// ammo's count under them needs it to be read whole, but never past a quarter of the way in.
	const spare = inside.w - 2 * column - label - 2 * clear;
	const half = Math.min(inside.w / 4 - 6, Math.max(column / 2 + Math.max(0, spare / 4), least / 2));
	const middles = [inside.x + half, inside.x + inside.w - half];
	const small = fitted(c, carry, (px) => sans(px, 700), 2 * half, 34, 30);

	// Down a column: the shots, their count, the boxes, their count; all of it centred in the inside.
	const under = 34; // from a drawing's foot to the baseline of its count
	const next = 18; // from that baseline to the next drawing's top
	const tall = ROUND.h + under + next + BOX.s + under;
	const top = inside.y + (inside.h - tall) / 2;
	const gunAt = top + ROUND.h / 2;
	const gunSaidAt = top + ROUND.h + under;
	const boxAt = gunSaidAt + next + BOX.s / 2;
	const boxSaidAt = gunSaidAt + next + BOX.s + under;

	states.forEach((s, nth) => {
		const x = middles[nth];
		shots(c, x, gunAt, s.left, holds);
		ammo(c, x, boxAt, s.count, s.gone);
		type(c, sans(size, 700), 0, 'center');
		set(c, counts[nth], x, gunSaidAt, INK);
		type(c, sans(small, 700), 0, 'center');
		set(c, carried[nth], x, boxSaidAt, INK);
	});
	c.textAlign = 'left';

	// The arrow, across the middle of the columns, with what is pressed over it: the site's chevrons
	// and its word, their middle over the arrow's.
	const from = middles[0] + column / 2 + clear;
	const to = middles[1] - column / 2 - clear;
	const level = top + tall / 2;
	arrow(c, [from, level], [to, level]);
	const said = level - 22;
	const press = fitted(c, copy.reload, (px) => sans(px, 700), to - from - mark, 34, 30);
	type(c, sans(press, 700));
	const start = (from + to) / 2 - (mark + c.measureText(copy.reload).width) / 2;
	chevrons(c, start + 15, said - 12, 40, INK);
	set(c, copy.reload, start + mark, said, INK);
}
