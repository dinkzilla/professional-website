// Makes the photograph that is printed on the clipping, whole, so that no browser has to: in black
// and white, with the two who are marked on it given back some of their colour, and with what has
// been drawn on it in red marker (see MARKS in src/lib/shelf/hand.ts):
//
//   npm run print-photo
//
// It reads src/lib/assets/dig-site.jpg, and dig-site-colour.webp for the people (which
// scripts/colour-people.js cuts out of it), and writes dig-site-print.webp beside them, the same
// size. It is to be run again whenever either of those, the marks or the hand they are in changes.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MARKER, handStrokes } from '../src/lib/shelf/hand.ts';

const assets = (name) => fileURLToPath(new URL(`../src/lib/assets/${name}`, import.meta.url));

// How much of their colour the two of them are given back in a photograph that is otherwise black
// and white: none of it at 0, when they are as grey as everyone else, and all of it at 1.
const TINT = 0.6;
// How wide the pen is, in the photograph's pixels: about a hundredth of its width.
const PEN = 10.9;

const photo = sharp(assets('dig-site.jpg'));
const { width, height } = await photo.metadata();
const rgb = await photo.removeAlpha().raw().toBuffer();
const people = await sharp(assets('dig-site-colour.webp')).ensureAlpha().raw().toBuffer();
if (people.length !== width * height * 4) throw new Error('dig-site-colour.webp is not the size of dig-site.jpg');

// Its tones, and none of its colour, but for the people.
for (let n = 0; n < width * height; n++) {
	const at = n * 3;
	const grey = 0.3 * rgb[at] + 0.59 * rgb[at + 1] + 0.11 * rgb[at + 2];
	const solid = (people[n * 4 + 3] / 255) * TINT;
	for (let k = 0; k < 3; k++) rgb[at + k] = Math.round(grey * (1 - solid) + people[n * 4 + k] * solid);
}

// The marker, a stroke at a time, each darkening what is under it.
const strokes = handStrokes().map((line) => ({
	input: Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
			`<polyline points="${line.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}" fill="none" ` +
			`stroke="${MARKER.color}" stroke-opacity="${MARKER.alpha}" stroke-width="${PEN}" ` +
			`stroke-linecap="round" stroke-linejoin="round"/></svg>`
	),
	blend: 'multiply'
}));

const out = process.argv[2] ?? assets('dig-site-print.webp');
await sharp(rgb, { raw: { width, height, channels: 3 } }).composite(strokes).webp({ quality: 88 }).toFile(out);
console.log(`${out}: ${width} by ${height}, ${strokes.length} strokes`);
