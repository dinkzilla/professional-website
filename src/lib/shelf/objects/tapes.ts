// The two cassettes in their cases, one lying on the other, on the shelf in front of the trophy
// (see trophy.ts).

import { BoxGeometry, Group, MeshStandardMaterial } from 'three';
import { catalogue } from '../catalogue.ts';
import { dark, mesh, printed } from '../parts.ts';
import type { Placement } from '../types.ts';

// The tapes are made to the scale of the player in the rack below them (see cassette.ts), which
// is bigger than the room's: a cassette is 100 mm by 64, and it has to fill that player's door,
// which makes a metre this many units.
export const METRE = 2.89;
// A cassette's case as it lies on its back, which is 109 mm by 70 by 17: this long, this far from
// its spine to the edge it opens at, and this thick. It is clear, and its plastic is this thick.
// Inside is the card, which is the cover under the lid and folds round to be the spine, and the
// cassette behind that.
const CASE = { long: 0.109 * METRE, short: 0.07 * METRE, thick: 0.017 * METRE, shell: 0.0015 * METRE };
const PX = 2400; // of a printed panel, per world unit
const clear = new MeshStandardMaterial({ color: 0xf2f6f7, roughness: 0.08, transparent: true, opacity: 0.2 });
const lettered = (px: number) => `600 ${px}px system-ui, sans-serif`;

/** A panel of the card, `w` by `h` (world units), as a material, with whatever `print` draws on it. */
function panel(w: number, h: number, print: (c: CanvasRenderingContext2D, W: number, H: number) => void) {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(w * PX);
	canvas.height = Math.round(h * PX);
	print(canvas.getContext('2d')!, canvas.width, canvas.height);
	return new MeshStandardMaterial({ map: printed(canvas), roughness: 0.75 });
}

/**
 * A cassette in its case, lying on its back with its spine to the front, as a book would with its
 * title the right way up: the top of its cover is to the left. There is nothing to print on its
 * card yet: a block of colour stands in for the cover's picture, with the tape's name under it,
 * and the name is on the spine.
 */
function tape(title: string, ground: string, ink: string, block: string) {
	return () => {
		const g = new Group();
		const w = CASE.long - 2 * CASE.shell;
		const h = CASE.thick - 2 * CASE.shell;
		const d = CASE.short - 2 * CASE.shell;
		const cover = panel(w, d, (c, W, H) => {
			// Drawn as it is read, upright, and turned to lie along the case.
			c.translate(0, H);
			c.rotate(-Math.PI / 2);
			const edge = H * 0.1;
			c.fillStyle = ground;
			c.fillRect(0, 0, H, W);
			c.fillStyle = block;
			c.fillRect(edge, edge, H - 2 * edge, H - 2 * edge);
			c.fillStyle = ink;
			c.font = lettered(H * 0.13);
			c.textBaseline = 'top';
			c.fillText(title, edge, H + edge * 0.4);
			c.fillRect(edge, W - edge - H * 0.012, H - 2 * edge, H * 0.012);
		});
		const spine = panel(w, h, (c, W, H) => {
			c.fillStyle = ground;
			c.fillRect(0, 0, W, H);
			c.fillStyle = ink;
			c.font = lettered(H * 0.5);
			c.textBaseline = 'middle';
			c.fillText(title, H * 0.6, H / 2);
			c.fillStyle = block;
			c.fillRect(W - H * 1.6, H * 0.25, H, H * 0.5);
		});
		// Everything in the case is one block: the cover on top, the spine at the front, and the
		// black of the cassette wherever else it shows through.
		g.add(mesh(new BoxGeometry(w, h, d), [dark, dark, cover, dark, spine, dark], 0, CASE.thick / 2, 0));
		// The case casts no shadow of its own: what is in it does, and it is as good as that size.
		const shell = mesh(new BoxGeometry(CASE.long, CASE.thick, CASE.short), clear, 0, CASE.thick / 2, 0);
		shell.castShadow = false;
		g.add(shell);
		return g;
	};
}

// Their cards, the lower tape's first.
const CARDS = [
	{ ground: '#232326', ink: '#e6e1d4', block: '#d9a400' },
	{ ground: '#e6e1d4', ink: '#1b1b1d', block: '#77767a' }
];
// They lie at the front of the shelf, spines to the front, with the trophy standing behind
// them (see trophy.ts): each is a little askew, and neither is square to the other. They are as
// far along as puts them under the trophy as the rack is seen, which is from its left, so what
// stands further back looks to be further to the left than it is.
const STACK = { x: 0.31, back: 0.179 };
const ASKEW = [
	{ x: 0, back: 0, yaw: 0.05 },
	{ x: 0.006, back: 0.008, yaw: -0.06 }
];
/** How tall the two of them stand together, which the trophy behind them has to be lifted over. */
export const STACKED = CARDS.length * CASE.thick;

export const tapePlacements: Placement[] = CARDS.map((card, i) => {
	const id = `tape-${i + 1}`;
	// The name on its card is the tape's name in the catalogue.
	const title = catalogue.find((entry) => entry.id === id)!.label;
	return {
		id,
		shelf: 2,
		x: STACK.x + ASKEW[i].x,
		back: STACK.back + ASKEW[i].back,
		yaw: ASKEW[i].yaw,
		up: i * CASE.thick,
		// Its cover to the viewer and the right way up, tipped back and turned a little.
		held: { pitch: 1.2, yaw: -Math.PI / 2 + 0.25 },
		build: tape(title, card.ground, card.ink, card.block)
	};
});
