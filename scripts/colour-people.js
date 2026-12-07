// Cuts the people who are marked on the clipping's photograph out of it, to be put back in colour
// over the black and white it is printed in (see scripts/print-photo.js, which is to be run after this):
//
//   node scripts/colour-people.js
//
// It reads src/lib/assets/dig-site.jpg and writes dig-site-colour.webp beside it: the same
// picture, the same size, and clear everywhere but on those people. Who they are is drawn round
// below by hand, in the photograph's own pixels, so this is to be run again only if the
// photograph changes or an outline wants mending.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const assets = (name) => fileURLToPath(new URL(`../src/lib/assets/${name}`, import.meta.url));

// Each person as the shapes that cover them, each a ring of points.
const OUTLINES = {
	// Crouched in the middle: the shirt, the arm that is in shadow, and what shows of the jeans.
	// The right of it is the edge of the one who is bending over in front.
	matt: [
		[
			[414, 463],
			[424, 457.5],
			[436, 450.5],
			[448, 442.5],
			[460, 435.5],
			[470, 435],
			[478, 440],
			[480, 446],
			[468, 456],
			[462, 470],
			[462, 494],
			[463, 510],
			[465, 522],
			[468, 532],
			[475, 540],
			[475, 551],
			[455, 556],
			[432, 556],
			[400, 548],
			[376, 549],
			[368, 531],
			[368, 508],
			[375, 497],
			[374, 482],
			[370, 470],
			[371, 458],
			[376, 450],
			[387, 446],
			[400, 448],
			[410, 460]
		]
	],
	// Standing at the right: the hat, and under it the rest of her, down to where the head of the
	// one in front hides her feet.
	kiki: [
		[
			[1062, 238],
			[1066, 232],
			[1075, 228],
			[1085, 224],
			[1086, 215],
			[1090, 209],
			[1100, 206],
			[1112, 207],
			[1121, 212],
			[1124, 220],
			[1126, 225],
			[1137, 229],
			[1145, 236],
			[1146, 242],
			[1140, 248],
			[1125, 251],
			[1105, 252],
			[1085, 249],
			[1070, 245],
			[1062, 241]
		],
		[
			[1083, 249],
			[1079, 265],
			[1077, 290],
			[1075, 310],
			[1071, 320],
			[1072, 327],
			[1069, 340],
			[1065, 353],
			[1063, 370],
			[1066, 383],
			[1075, 381],
			[1078, 386],
			[1080, 402],
			[1086, 427],
			[1091, 452],
			[1093, 462],
			[1137, 461],
			[1140, 440],
			[1139, 428],
			[1143, 428],
			[1149, 420],
			[1151, 405],
			[1152, 392],
			[1153, 380],
			[1159, 372],
			[1160, 340],
			[1160, 315],
			[1159, 290],
			[1156, 272],
			[1148, 262],
			[1138, 255],
			[1130, 250]
		]
	]
};

const photo = sharp(assets('dig-site.jpg'));
const { width, height } = await photo.metadata();
const shapes = Object.values(OUTLINES)
	.flat()
	.map((ring) => `<polygon points="${ring.map((point) => point.join(',')).join(' ')}"/>`)
	.join('');
// White where the people are, and a little soft at the edge, where no outline is exact.
const mask = await sharp(
	Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g fill="#fff">${shapes}</g></svg>`)
)
	.flatten({ background: '#000' })
	.greyscale()
	.blur(0.8)
	.raw()
	.toBuffer();
// The picture with that as how solid it is, and nothing kept of it where it is clear.
const rgb = await photo.removeAlpha().raw().toBuffer();
const cut = Buffer.alloc(width * height * 4);
for (let n = 0; n < width * height; n++) {
	if (!mask[n]) continue;
	rgb.copy(cut, n * 4, n * 3, n * 3 + 3);
	cut[n * 4 + 3] = mask[n];
}
const out = process.argv[2] ?? assets('dig-site-colour.webp');
await sharp(cut, { raw: { width, height, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toFile(out);
console.log(`${out}: ${width} by ${height}`);
