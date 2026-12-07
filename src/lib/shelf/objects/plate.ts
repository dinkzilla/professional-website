// The plate on the front of the trophy's plinth (see trophy.ts), and what is engraved on it.

import { BoxGeometry, MeshStandardMaterial } from 'three';
import cinzel from '@fontsource-variable/cinzel/files/cinzel-latin-wght-normal.woff2?url';
import { catalogue } from '../catalogue.ts';
import { mesh, printed } from '../parts.ts';
import type { Link } from '../types.ts';

// What is engraved on it is in the catalogue: what was won, who gave it, and when, which are cut
// in capitals whatever they are there, and where a press on the plate goes once the trophy has
// been picked up.
const INSCRIPTION = catalogue.find((entry) => entry.id === 'trophy')!.inscription!;

// A strip of brass, this wide, this tall and this thick, held on by a pin at each end.
export const PLATE = { w: 0.16, h: 0.05, thick: 0.0012 };

// The face it is cut in: capitals after the ones on Roman monuments, which is what an engraver
// has for a plate like this. Without it, whatever seriffed face is to hand.
const PLATE_FACE = 'Trophy Cinzel';
const ROMAN = `'${PLATE_FACE}', Georgia, 'Times New Roman', serif`;

/**
 * Fetch the typeface the plate is engraved in, which is to be done before any object is built.
 * If it cannot be had, it is done without.
 */
export async function loadPlate() {
	const face = new FontFace(PLATE_FACE, `url(${cinzel})`, { weight: '400 900' });
	document.fonts.add(await face.load());
}

// How the plate is laid out, as shares of its width (across) or of the height of the smaller
// lettering's capitals (down). The lines are all one width, which is `measure`: the award's name
// is made as large as fills it, and who gave it is spaced out to it at the size that needs
// `spaced` between its letters. The year is the same size, spaced wider, with a rule either side
// of it that runs out to the same width.
const LAYOUT = {
	measure: 0.84,
	pin: 0.045, // the middle of a pin, from its end of the plate
	award: { weight: 700, spaced: 0.045 }, // between letters, in the letters' own size
	givenBy: { weight: 600, spaced: 0.09 },
	year: { weight: 600, spaced: 0.32 },
	between: 1.1, // from the foot of one line to the top of the next
	beside: 1.1 // from the year to the rule either side of it
};

/**
 * The face of the plate, drawn at this many px to the unit: brushed brass, the inscription
 * engraved in it, and the heads of its two pins.
 */
export function engraving(PX = 5000) {
	const canvas = document.createElement('canvas');
	const W = (canvas.width = Math.round(PLATE.w * PX));
	const H = (canvas.height = Math.round(PLATE.h * PX));
	const c = canvas.getContext('2d')!;
	// The plate's colour is in what is printed on it, which is all the colour it has. It is
	// brushed along its length: a little paler through the middle than at its top and bottom,
	// and streaked.
	const brushed = c.createLinearGradient(0, 0, 0, H);
	brushed.addColorStop(0, '#c99b30');
	brushed.addColorStop(0.5, '#ddb244');
	brushed.addColorStop(1, '#c4962d');
	c.fillStyle = brushed;
	c.fillRect(0, 0, W, H);
	for (let i = 0; i < H * 3; i++) {
		c.fillStyle = Math.random() < 0.5 ? 'rgba(255, 240, 190, 0.05)' : 'rgba(70, 45, 0, 0.05)';
		const from = Math.random() * W;
		c.fillRect(from, Math.random() * H, W * (0.2 + 0.8 * Math.random()), 1);
	}

	// The light is from the upper left. A cut has a wall that it does not reach, which is the
	// one along the cut's upper and left sides, and is nearly black. The rest of the cut is a dull
	// brown, and its far edge, where the plate begins again, catches the light.
	const WALL = '#150e04';
	const CUT = '#4a350c';
	const LIP = 'rgba(255, 240, 185, 0.9)';
	// The cuts are drawn on a sheet of their own, so that the brown can be laid only where there
	// is a cut for it, and then the sheet is laid on the plate.
	const sheet = document.createElement('canvas');
	sheet.width = W;
	sheet.height = H;
	const cuts = sheet.getContext('2d')!;
	/** Cut whatever `draw` draws, this deep: as far as the wall's shadow lies across it. */
	const cut = (deep: number, draw: (on: CanvasRenderingContext2D, x: number, y: number) => void) => {
		c.fillStyle = LIP;
		draw(c, deep * 0.6, deep * 0.6);
		cuts.globalCompositeOperation = 'source-over';
		cuts.fillStyle = WALL;
		draw(cuts, 0, 0);
		cuts.globalCompositeOperation = 'source-atop';
		cuts.fillStyle = CUT;
		draw(cuts, deep, deep);
	};

	// A line of capitals with this much put between its letters, which is done a letter at a
	// time: how wide it is at a given size, and the drawing of it, from its left end, standing
	// on `y`.
	type Line = { text: string; weight: number; spaced: number };
	const face = (line: Line, px: number) => `${line.weight} ${px}px ${ROMAN}`;
	const width = (line: Line, px: number) => {
		c.font = face(line, px);
		return [...line.text].reduce((sum, letter) => sum + c.measureText(letter).width, 0) + (line.text.length - 1) * line.spaced * px;
	};
	const set = (line: Line, px: number, left: number, y: number) =>
		cut(Math.max(1.5, px * 0.06), (on, dx, dy) => {
			on.font = face(line, px);
			on.textAlign = 'left';
			on.textBaseline = 'alphabetic';
			let x = left + dx;
			for (const letter of line.text) {
				on.fillText(letter, x, y + dy);
				x += on.measureText(letter).width + line.spaced * px;
			}
		});

	const award = { text: INSCRIPTION.award.toUpperCase(), ...LAYOUT.award };
	const givenBy = { text: INSCRIPTION.givenBy.toUpperCase(), ...LAYOUT.givenBy };
	const year = { text: INSCRIPTION.year, ...LAYOUT.year };
	const measure = W * LAYOUT.measure;
	const left = (W - measure) / 2;
	const large = (100 * measure) / width(award, 100);
	const small = (100 * measure) / width(givenBy, 100);
	// How tall a capital stands, in its own size.
	c.font = face(award, 100);
	const capital = c.measureText('H').actualBoundingBoxAscent / 100;
	const gap = LAYOUT.between * small * capital;
	const tall = (large + 2 * small) * capital + 2 * gap;
	let y = (H - tall) / 2 + large * capital;
	set(award, large, left, y);
	y += gap + small * capital;
	set(givenBy, small, left, y);
	y += gap + small * capital;
	const across = width(year, small);
	set(year, small, (W - across) / 2, y);
	// The rules either side of the year, level with the middle of its figures.
	const hair = Math.max(1.5, small * 0.07);
	const clear = LAYOUT.beside * small * capital;
	const run = (measure - across) / 2 - clear;
	for (const from of [left, left + measure - run]) {
		cut(hair * 0.7, (on, dx, dy) => on.fillRect(from + dx, y - (small * capital) / 2 - hair / 2 + dy, run, hair));
	}
	c.drawImage(sheet, 0, 0);

	// The pins' heads: domed, lit from the same side, each with a shadow under it.
	const r = H * 0.045;
	for (const x of [W * LAYOUT.pin, W * (1 - LAYOUT.pin)]) {
		c.fillStyle = 'rgba(40, 25, 0, 0.55)';
		c.beginPath();
		c.arc(x + r * 0.25, H / 2 + r * 0.3, r * 1.1, 0, Math.PI * 2);
		c.fill();
		const dome = c.createRadialGradient(x - r * 0.35, H / 2 - r * 0.35, r * 0.1, x, H / 2, r);
		dome.addColorStop(0, '#fff0b8');
		dome.addColorStop(0.5, '#d9ad40');
		dome.addColorStop(1, '#8c6a18');
		c.fillStyle = dome;
		c.beginPath();
		c.arc(x, H / 2, r, 0, Math.PI * 2);
		c.fill();
	}
	return canvas;
}

/**
 * The plate, its back at the origin and its face to the front. Once the trophy has been picked
 * up, the whole of its face is a link.
 */
export function plate() {
	const edge = new MeshStandardMaterial({ color: 0xc99b30, roughness: 0.35, metalness: 0.35 });
	const face = new MeshStandardMaterial({ map: printed(engraving()), roughness: 0.35, metalness: 0.35 });
	const geometry = new BoxGeometry(PLATE.w, PLATE.h, PLATE.thick).translate(0, 0, PLATE.thick / 2);
	const m = mesh(geometry, [edge, edge, edge, edge, face, edge]);
	m.castShadow = false;
	const link: Link = { href: INSCRIPTION.about.href, u: [0, 1], v: [0, 1] };
	m.userData.links = [link];
	return m;
}
