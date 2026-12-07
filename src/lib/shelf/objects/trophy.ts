// The trophy on the shelf beside the skull, and the photograph clipped to its rim.

import {
	BoxGeometry,
	BufferGeometry,
	CanvasTexture,
	CatmullRomCurve3,
	CylinderGeometry,
	EquirectangularReflectionMapping,
	ExtrudeGeometry,
	Float32BufferAttribute,
	Group,
	LatheGeometry,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	RepeatWrapping,
	SRGBColorSpace,
	Shape,
	SplineCurve,
	TubeGeometry,
	Vector2,
	Vector3,
	type Material
} from 'three';
import { silver, mesh, printed, smooth } from '../parts.ts';
import type { Placement, Works } from '../types.ts';
import { plate } from './plate.ts';
import { handLength, marker } from './skull.ts';
import { METRE, STACKED } from './tapes.ts';
import photo from '#lib/assets/trophy/photo.webp';

// It is laid out below at the room's scale, which is two units to the metre, and then made to
// the scale of the tapes beside it, which is the tape player's and bigger (see tapes.ts): things
// that stand together have to agree, and what is on its plate has to be read.
export const SCALE = METRE / 2;

// A small cup, of the kind that is given out by the dozen: gilt, with two handles, on a square
// plinth of dark lacquered wood that has a plate on its front for what it was won for (see
// plate.ts). The
// plinth is this wide, each way, and this tall: wider than the cup, and tall for it, because the
// plate is, and the plate has to be read. The lowest `step` of it is a step wider by `out` all
// round, which stands on a pad of felt, `felt` thick. Its upright edges are rounded by `round`
// and the others bevelled by `bevel`, as a joiner eases the edges of anything that is to be
// lacquered.
export const PLINTH = { w: 0.19, h: 0.094, step: 0.012, out: 0.005, felt: 0.003, round: 0.002, bevel: 0.0025 };
// The cup's rim is this far out and this far above the shelf.
const RIM = { r: 0.074, y: PLINTH.h + 0.246 };

// The cup's outline, as how far out it is at each height above the plinth. It is turned, as the
// real thing is spun, so it is a run of curves with a crease wherever one meets the next: the
// edge of the foot, a step, the dome of the foot, a bead, the stem, the knop on it, the stem
// again, another bead, and then the bowl, which ends in a rim that is rolled over outward.
const OUTSIDE = [
	[
		[0.047, 0],
		[0.047, 0.004]
	],
	[
		[0.047, 0.004],
		[0.044, 0.0062]
	],
	[
		[0.044, 0.0062],
		[0.0385, 0.0068]
	],
	[
		[0.0385, 0.0068],
		[0.0365, 0.011],
		[0.028, 0.017],
		[0.018, 0.0215],
		[0.0125, 0.027]
	],
	[
		[0.0125, 0.027],
		[0.0158, 0.0295],
		[0.0125, 0.032]
	],
	[
		[0.0125, 0.032],
		[0.0088, 0.037],
		[0.0076, 0.046],
		[0.009, 0.052]
	],
	[
		[0.009, 0.052],
		[0.016, 0.0555],
		[0.0195, 0.062],
		[0.016, 0.0685],
		[0.009, 0.072]
	],
	[
		[0.009, 0.072],
		[0.0076, 0.078],
		[0.0086, 0.084]
	],
	[
		[0.0086, 0.084],
		[0.0122, 0.0865],
		[0.0086, 0.089]
	],
	[
		[0.0086, 0.089],
		[0.013, 0.093],
		[0.028, 0.099],
		[0.042, 0.109],
		[0.051, 0.125],
		[0.0565, 0.15],
		[0.0605, 0.18],
		[0.065, 0.21],
		[0.0702, 0.2355]
	],
	[
		[0.0702, 0.2355],
		[0.0732, 0.2385],
		[RIM.r, 0.2422],
		[0.0732, 0.2455],
		[0.071, 0.246]
	]
];
// The hollow of the bowl, from the rim down to the middle.
const HOLLOW = [
	[
		[0.071, 0.246],
		[0.0692, 0.2435]
	],
	[
		[0.0692, 0.2435],
		[0.0672, 0.236],
		[0.062, 0.21],
		[0.0575, 0.18],
		[0.0535, 0.15],
		[0.048, 0.127],
		[0.039, 0.112],
		[0.025, 0.103],
		[0, 0.1]
	]
];
// A handle, from where it leaves the bowl, near the rim, to where it comes back to it, lower
// down: an ear, which goes up before it goes out. It is a strap, not a rod: `thick` through,
// and thicker where it springs from the bowl, and `wide` across, wider by `sprung` where it
// springs from the bowl and by `back` where it comes back than it is between.
const HANDLE = [
	[0.062, 0.212],
	[0.078, 0.226],
	[0.097, 0.232],
	[0.111, 0.218],
	[0.115, 0.195],
	[0.108, 0.168],
	[0.094, 0.146],
	[0.078, 0.131],
	[0.062, 0.121],
	[0.046, 0.117]
];
const STRAP = { thick: 0.0052, wide: 0.0078, sprung: 0.003, back: 0.001 };
const raised = ([r, y]: number[]) => new Vector2(r, PLINTH.h + y);
/** The points of an outline given as curves: each curve's ends are kept, so the last point of one is the first of the next, twice, which is what makes a crease of it. */
const turned = (curves: number[][][]) =>
	curves.flatMap((curve) => (curve.length > 2 ? new SplineCurve(curve.map(raised)).getPoints(curve.length * 5) : curve.map(raised)));
const bowl = turned(OUTSIDE);

// The clip's body is enamelled a bright blue.
export const enamel = new MeshStandardMaterial({ color: 0x1f6dff, roughness: 0.4 });

/**
 * What the cup and its plinth reflect: the room, all the way round, as it is from the shelf. It is
 * drawn, not taken from the room: most of what the cup shows the viewer is behind the viewer,
 * where nothing has been built. Across it is the way round, from the left (the skull), by the
 * wall behind, the right (the open door, and the window past it) and the front (the room, and
 * the lamp that lights the wall) to the left again. Up it is from the tray underfoot to the shelf
 * overhead. It is kept dim, as the room is, but for the daylight and the lamp.
 */
export function surroundings() {
	const W = 512;
	const H = 256;
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	// Where a direction is on it: `round` in turns from the left, by the back, and `up` in
	// degrees above level.
	const X = (round: number) => round * W;
	const Y = (up: number) => (0.5 - up / 180) * H;
	const glow = (round: number, up: number, r: number, stops: [number, string][]) => {
		// Twice, a whole picture apart, so that what is at the left edge is at the right as well.
		for (const lap of [-1, 0, 1]) {
			const x = X(round + lap);
			const g = c.createRadialGradient(x, Y(up), 0, x, Y(up), r * W);
			for (const [at, colour] of stops) g.addColorStop(at, colour);
			c.fillStyle = g;
			c.fillRect(x - r * W, Y(up) - r * W, 2 * r * W, 2 * r * W);
		}
	};
	// The room: the ceiling, the walls, and the boards of the floor.
	const room = c.createLinearGradient(0, 0, 0, H);
	room.addColorStop(0, '#141312');
	room.addColorStop(0.38, '#2b2926');
	room.addColorStop(0.5, '#34312c');
	room.addColorStop(0.56, '#2d2016');
	room.addColorStop(1, '#150e09');
	c.fillStyle = room;
	c.fillRect(0, 0, W, H);
	// The wall behind, which is near and is lit: brightest above, where the lamp falls on it.
	glow(0.25, 14, 0.2, [
		[0, 'rgba(150, 139, 122, 0.95)'],
		[0.55, 'rgba(104, 97, 86, 0.6)'],
		[1, 'rgba(60, 56, 50, 0)']
	]);
	// The skull, to the left: old bone, close by, and the back of its frill at that, which is
	// in its own shade.
	glow(0, 4, 0.1, [
		[0, 'rgba(112, 104, 88, 0.8)'],
		[0.6, 'rgba(84, 78, 66, 0.45)'],
		[1, 'rgba(60, 56, 48, 0)']
	]);
	// The open door, to the right and a little behind: the sky, the hills and the water, and
	// the grass at its foot. Then the sun it lets in, on the floor.
	const door = c.createLinearGradient(0, Y(33), 0, Y(-34));
	door.addColorStop(0, '#f4f8fa');
	door.addColorStop(0.42, '#dfeaf0');
	door.addColorStop(0.5, '#86a889');
	door.addColorStop(0.62, '#8db7cf');
	door.addColorStop(0.86, '#8fb4c8');
	door.addColorStop(1, '#7fa45c');
	c.fillStyle = door;
	c.fillRect(X(0.408), Y(33), X(0.052), Y(-34) - Y(33));
	glow(0.47, -38, 0.07, [
		[0, 'rgba(255, 226, 170, 0.85)'],
		[1, 'rgba(120, 90, 50, 0)']
	]);
	// The window, further round to the right: the trees outside it.
	const pane = c.createLinearGradient(0, Y(30), 0, Y(4));
	pane.addColorStop(0, '#eef4e2');
	pane.addColorStop(1, '#8fb26a');
	c.fillStyle = pane;
	c.fillRect(X(0.585), Y(30), X(0.07), Y(4) - Y(30));
	// The lamp, in front and above: what lights the wall behind the rack.
	glow(0.765, 24, 0.09, [
		[0, 'rgba(255, 246, 224, 1)'],
		[0.16, 'rgba(255, 236, 196, 0.95)'],
		[0.4, 'rgba(190, 150, 100, 0.3)'],
		[1, 'rgba(90, 70, 50, 0)']
	]);
	// Overhead and underfoot, what is nearest: the shelf above, which is black, and the tray,
	// which is red where it is lit.
	const near = c.createLinearGradient(0, 0, 0, H);
	near.addColorStop(0, 'rgba(6, 6, 6, 1)');
	near.addColorStop(0.2, 'rgba(6, 6, 6, 0.9)');
	near.addColorStop(0.3, 'rgba(6, 6, 6, 0)');
	near.addColorStop(0.72, 'rgba(60, 10, 10, 0)');
	near.addColorStop(0.82, 'rgba(70, 12, 12, 0.85)');
	near.addColorStop(1, 'rgba(28, 6, 6, 1)');
	c.fillStyle = near;
	c.fillRect(0, 0, W, H);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.mapping = EquirectangularReflectionMapping;
	return map;
}

/**
 * The plinth's wood: a dark red-brown hardwood under lacquer, its grain running along the block,
 * never quite straight. It is laid on the plinth by the unit, and repeats every `GRAIN` of them:
 * each line of the grain wanders a whole number of times in that, so that it meets itself.
 */
const GRAIN = 0.28;
export function wood() {
	const PX = 256;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = PX;
	const c = canvas.getContext('2d')!;
	c.fillStyle = '#56301a';
	c.fillRect(0, 0, PX, PX);
	// Broad bands of darker and paler growth first, and then the fine lines over them.
	const line = (y: number, width: number, colour: string) => {
		const sway = 1 + Math.random() * 3;
		const turns = 1 + Math.floor(Math.random() * 3);
		const from = Math.random() * Math.PI * 2;
		c.strokeStyle = colour;
		c.lineWidth = width;
		c.beginPath();
		for (let x = 0; x <= PX; x += 4) {
			const at = y + sway * Math.sin(from + (x / PX) * turns * Math.PI * 2);
			if (x) c.lineTo(x, at);
			else c.moveTo(x, at);
		}
		c.stroke();
	};
	for (let i = 0; i < 14; i++) {
		const dark = Math.random() < 0.6;
		line(Math.random() * PX, 6 + Math.random() * 16, dark ? `rgba(30, 12, 5, ${0.1 + 0.2 * Math.random()})` : `rgba(140, 82, 44, ${0.06 + 0.1 * Math.random()})`);
	}
	for (let i = 0; i < 110; i++) {
		const dark = Math.random() < 0.7;
		line(Math.random() * PX, 0.6 + Math.random() * 1.2, dark ? `rgba(24, 9, 3, ${0.15 + 0.35 * Math.random()})` : `rgba(170, 104, 60, ${0.08 + 0.14 * Math.random()})`);
	}
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.wrapS = map.wrapT = RepeatWrapping;
	map.repeat.set(1 / GRAIN, 1 / GRAIN);
	map.anisotropy = 8;
	return map;
}

/**
 * A block of the plinth, `w` square and `h` tall, standing on y = 0: its upright edges rounded
 * and its top and bottom ones bevelled (see PLINTH).
 */
export function block(w: number, h: number, material: Material) {
	const { round, bevel } = PLINTH;
	// Its plan, which the bevels stand out from by their own width.
	const e = w / 2 - bevel;
	const plan = new Shape();
	plan.moveTo(-e + round, -e);
	for (const [x, z] of [
		[1, -1],
		[1, 1],
		[-1, 1],
		[-1, -1]
	]) {
		// Along a side to just short of the corner, and round it. The sides go round the way
		// the corners are listed: along x where the corner's two signs differ, along z where not.
		if (x !== z) {
			plan.lineTo(x * (e - round), z * e);
			plan.quadraticCurveTo(x * e, z * e, x * e, z * (e - round));
		} else {
			plan.lineTo(x * e, z * (e - round));
			plan.quadraticCurveTo(x * e, z * e, x * (e - round), z * e);
		}
	}
	const geometry = new ExtrudeGeometry(plan, {
		depth: h - 2 * bevel,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelSegments: 2,
		curveSegments: 4
	});
	// Drawn lying down, and stood up.
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, bevel, 0);
	return mesh(geometry, material);
}

/**
 * One of the cup's handles, on the left (-1) or the right (1): a strap bent to the line of
 * HANDLE, which lies in the plane of the two of them.
 */
function handle(side: number, material: Material) {
	const ALONG = 44;
	const ROUND = 10;
	const line = new SplineCurve(HANDLE.map(raised));
	const positions: number[] = [];
	const indices: number[] = [];
	for (let i = 0; i <= ALONG; i++) {
		const t = i / ALONG;
		const at = line.getPoint(t);
		const along = line.getTangent(t);
		// Wider at its two ends than between them, and more so where it springs from the bowl.
		const wide = STRAP.wide + STRAP.sprung * (1 - t) ** 3 + STRAP.back * t ** 3;
		const thick = STRAP.thick * (1 + 0.35 * (1 - t) ** 3 - 0.12 * Math.sin(Math.PI * t));
		for (let j = 0; j < ROUND; j++) {
			const a = (j / ROUND) * Math.PI * 2;
			// Its section: an oval, through the strap in the handle's plane and across it out of that.
			const through = (thick / 2) * Math.cos(a);
			positions.push(side * (at.x + along.y * through), at.y - along.x * through, (wide / 2) * Math.sin(a));
		}
	}
	for (let i = 0; i < ALONG; i++) {
		for (let j = 0; j < ROUND; j++) {
			const p = i * ROUND + j;
			const q = i * ROUND + ((j + 1) % ROUND);
			// The left one is the right one in a mirror, which turns its faces inside out, so they
			// are wound the other way.
			if (side > 0) indices.push(p, p + ROUND, q, q, p + ROUND, q + ROUND);
			else indices.push(p, q, p + ROUND, q, q + ROUND, p + ROUND);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return mesh(geometry, material);
}

/**
 * The shade under the plinth, where it stands on the tray: darkest against it and gone a little
 * way out. A sheet lying just clear of the tray, `reach` wider than the plinth all round.
 */
export function shade(reach: number) {
	const PX = 64;
	const half = PLINTH.w / 2 + PLINTH.out;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = PX;
	const c = canvas.getContext('2d')!;
	const picture = c.createImageData(PX, PX);
	for (let j = 0; j < PX; j++) {
		for (let i = 0; i < PX; i++) {
			// How far this is outside the plinth's foot.
			const x = Math.abs(((i + 0.5) / PX - 0.5) * 2 * (half + reach)) - half;
			const z = Math.abs(((j + 0.5) / PX - 0.5) * 2 * (half + reach)) - half;
			const out = Math.hypot(Math.max(x, 0), Math.max(z, 0));
			picture.data[(j * PX + i) * 4 + 3] = 255 * 0.7 * (1 - smooth(0, reach, out)) ** 2;
		}
	}
	c.putImageData(picture, 0, 0);
	const map = new CanvasTexture(canvas);
	const y = 0.0008;
	const e = half + reach;
	const flat = new BufferGeometry();
	flat.setAttribute('position', new Float32BufferAttribute([-e, y, -e, e, y, -e, -e, y, e, e, y, e], 3));
	flat.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
	flat.setIndex([0, 2, 1, 2, 3, 1]);
	const sheet = new Mesh(flat, new MeshBasicMaterial({ color: 0x000000, map, transparent: true, depthWrite: false }));
	// It is not part of the trophy to the pointer.
	sheet.raycast = () => {};
	return sheet;
}

// The photograph: a wide instant print, wider than it is tall, with a white border that is
// deepest at the bottom, where it is written on.
export const PHOTO = { w: 0.15, h: 0.129, thick: 0.001, edge: 0.00675, top: 0.009, bottom: 0.027 };
// What is written there, in the red marker the clipping under the skull is drawn on with (see
// skull.ts), and by the same hand: it is this much of the picture's width long.
const CAPTION = { text: 'My first giant check!', wide: 0.86, tilt: -0.012 };
// It hangs from the rim by its top edge, and the bowl is fuller than its rim is wide for some way
// down, so the print lies against the bowl: its foot is this far (radians) in from hanging straight.
const HANG = Math.min(...bowl.filter((at) => at.y < RIM.y - 0.02).map((at) => Math.atan2(RIM.r - at.x, RIM.y - at.y)));

// The binder clip that holds it there: this wide, its body this tall, of which `bite` is below
// the edge it is on. The body is `lip` either side of that edge where it grips and `spine` either
// side at its top. Its two wire handles, this long, lie back along its faces and stand up past it.
export const CLIP = { w: 0.038, h: 0.022, bite: 0.009, lip: 0.0045, spine: 0.0085, wire: 0.0011, handle: 0.05 };

/** The photograph, once fetched. */
let picture: HTMLImageElement | undefined;

/** Fetch the photograph. If it cannot be had, the print is grey where it would be. */
export async function loadPhotograph() {
	const fetched = Object.assign(new Image(), { src: photo });
	await fetched.decode();
	picture = fetched;
}

/**
 * The face of the print: the team with the plaque and the cheque (made by
 * model-originals/trophy/photo/make.cjs, which cuts it to the shape it has here).
 */
export function photograph() {
	const PX = 7500; // per world unit: it is looked at closely when the trophy is held
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(PHOTO.w * PX);
	canvas.height = Math.round(PHOTO.h * PX);
	const c = canvas.getContext('2d')!;
	c.fillStyle = '#f1efe9';
	c.fillRect(0, 0, canvas.width, canvas.height);
	const x = PHOTO.edge * PX;
	const y = PHOTO.top * PX;
	const w = canvas.width - 2 * x;
	const h = canvas.height - y - PHOTO.bottom * PX;
	if (picture) c.drawImage(picture, x, y, w, h);
	else {
		c.fillStyle = '#a3a19d';
		c.fillRect(x, y, w, h);
	}
	// The caption, across the middle of the bottom border: its small letters' tails hang below
	// the line it stands on, so that line is above the border's middle by less than half a capital.
	const high = (CAPTION.wide * w) / handLength(CAPTION.text);
	const at: [number, number] = [x + (w * (1 - CAPTION.wide)) / 2, y + h + (PHOTO.bottom * PX) / 2 + high * 0.38];
	marker(c, high * 0.15, [{ word: { text: CAPTION.text, at, high, tilt: CAPTION.tilt } }]);
	return printed(canvas);
}

// The pouch the developer was in is sealed inside the print's bottom border, and the whole of
// that border is thicker for it, from one edge of the print to the other and down to its foot:
// by `high`, which the face comes up to over `ramp`, starting `under` below the picture.
const POUCH = { high: 0.0011, under: 0.0015, ramp: 0.004 };

/**
 * The face of the print, as a sheet of its own to lie on the front of the card (which is
 * PHOTO.thick thick, and is to be made of `paper`, plain): flat over the picture, and stood
 * forward over the pouch, with the card that much thicker under it, which shows at the print's
 * edges. Its middle is the print's, and it faces +z.
 */
export function printFace(material: Material, paper: Material) {
	const { high, under, ramp } = POUCH;
	const flat = new PlaneGeometry(PHOTO.w, PHOTO.h, 1, 160);
	const at = flat.getAttribute('position');
	for (let i = 0; i < at.count; i++) {
		// Up from the print's foot.
		const y = at.getY(i) + PHOTO.h / 2;
		at.setZ(i, high * smooth(under, under + ramp, PHOTO.bottom - y));
	}
	flat.computeVertexNormals();
	const face = mesh(flat, material, 0, 0, PHOTO.thick / 2 + 0.00008);
	face.castShadow = false;
	// The thicker card, up to the middle of where the face comes down to the picture.
	const tall = PHOTO.bottom - under - ramp / 2;
	face.add(mesh(new BoxGeometry(PHOTO.w, tall, high), paper, 0, -PHOTO.h / 2 + tall / 2, high / 2 - 0.00004));
	return face;
}

/**
 * The clip, astride the edge it grips: that edge runs along x through the origin, and the clip's
 * body stands above it. It is the size CLIP gives unless it is given another, and its body is
 * enamelled unless it is given something else to be made of.
 */
export function binderClip(size = CLIP, steel: Material = enamel) {
	const g = new Group();
	const { w, h, bite, lip, spine, wire, handle } = size;
	// Its body is a strip of sprung steel folded to a triangle that is open along the lips and at
	// both ends, so that it is seen into from either end: the strip is this thick. Its two sides
	// are bowed out a little, as sprung steel is, and the folds at the spine are not sharp but
	// `folded` across, which is where the light catches it. Drawn end on, round the outside of
	// the strip and back round the inside of it, and then turned to run along the edge.
	const strip = Math.max(0.0007, w * 0.022);
	const folded = h * 0.14;
	const bowed = h * 0.045;
	const top = h - bite;
	// How far out a side is at a height: straight from the lip to the fold, and bowed.
	const sideAt = (y: number) => {
		const t = (y + bite) / (top - folded + bite);
		return lip + (spine - lip) * t + bowed * Math.sin(Math.PI * t);
	};
	const knees = [-bite, -bite + (top - folded + bite) * 0.35, -bite + (top - folded + bite) * 0.7, top - folded];
	const outline = (out: number) => [
		...knees.map((y) => new Vector2(sideAt(y) + out, y)),
		new Vector2(spine - folded * 0.7 + out * 0.4, top + out)
	];
	const mirrored = (points: Vector2[]) => points.map((at) => new Vector2(-at.x, at.y));
	const end = new Shape([
		...mirrored(outline(strip)),
		...outline(strip).reverse(),
		...outline(0),
		...mirrored(outline(0)).reverse()
	]);
	const body = mesh(new ExtrudeGeometry(end, { depth: w, bevelEnabled: false }), steel, w / 2, 0, 0);
	body.rotation.y = -Math.PI / 2;
	g.add(body);
	// Each lip of the strip is bent over outward and rolled, which is what the wire of a handle
	// turns in: a roll this far across, along the whole of the lip.
	const roll = wire * 1.9;
	for (const side of [-1, 1]) {
		const rolled = mesh(new CylinderGeometry(roll, roll, w, 10), steel, 0, -bite, side * (lip + strip / 2 + roll));
		rolled.rotation.z = Math.PI / 2;
		g.add(rolled);
	}
	// A handle is one length of wire: up from the lip at each end of the body, in to a waist, and
	// round in a loop at the top. Given as how far across it is at each distance from the lip.
	const half = [
		[0.355, 0.02],
		[0.33, 0.28],
		[0.225, 0.56],
		[0.225, 0.8],
		[0.145, 0.95],
		[0, 1]
	];
	const all = [...half, ...half.slice(0, -1).reverse().map(([across, along]) => [-across, along])];
	const path = new CatmullRomCurve3(all.map(([across, along]) => new Vector3(-across * w, along * handle, 0)));
	const slope = Math.atan2(spine - lip, h);
	for (const side of [-1, 1]) {
		const loop = mesh(new TubeGeometry(path, 48, wire, 6), silver, 0, -bite, side * (lip + strip / 2 + roll));
		loop.rotation.x = side * slope;
		g.add(loop);
	}
	return g;
}

function trophy() {
	// Its front is the side the plate is on, which is the side the photograph hangs on too.
	const g = new Group();
	g.scale.setScalar(SCALE);
	// Half the width of what it stands on, as it is in the room: what it rocks on (see wobble).
	g.userData.foot = (PLINTH.w / 2 + PLINTH.out) * SCALE;
	// Gilt is only what it reflects, and the wood is lacquered, so both are given the room to
	// reflect (see surroundings): this much of it, when the room's lights are up. The lacquer is
	// a satin one: it has a sheen, and is no mirror.
	const REFLECTED = { gilt: 1.5, wood: 0.4 };
	const room = surroundings();
	const gilt = new MeshStandardMaterial({ color: 0xf0c263, roughness: 0.2, metalness: 1, envMap: room, envMapIntensity: REFLECTED.gilt });
	const lacquered = new MeshStandardMaterial({ map: wood(), roughness: 0.38, envMap: room, envMapIntensity: REFLECTED.wood });
	const felt = new MeshStandardMaterial({ color: 0x17181a, roughness: 1 });

	// The plinth: a pad of felt, set in from its edge, then the step, then the block.
	const { w, h, step, out, felt: pad } = PLINTH;
	g.add(mesh(new BoxGeometry(w + 2 * out - 0.008, pad, w + 2 * out - 0.008), felt, 0, pad / 2, 0));
	const lower = block(w + 2 * out, step, lacquered);
	lower.position.y = pad;
	g.add(lower);
	const upper = block(w, h - pad - step, lacquered);
	upper.position.y = pad + step;
	g.add(upper);
	// The plate is in the middle of the block's front.
	const named = plate();
	named.position.set(0, pad + step + (h - pad - step) / 2, w / 2);
	g.add(named);
	const under = shade(0.03);
	g.add(under);

	// The cup is turned on a lathe from its outline, and its handles are put on either side.
	g.add(mesh(new LatheGeometry([...bowl, ...turned(HOLLOW)], 64), gilt));
	for (const side of [-1, 1]) g.add(handle(side, gilt));

	// The room's lights go down while something is held, and what the trophy reflects goes down
	// with them, unless it is the trophy that is held. Its shade stays on the tray: it fades as
	// the trophy is lifted off it.
	let dimmed = 0;
	let up = 0;
	const lit = () => {
		const k = 1 - dimmed * (1 - up);
		gilt.envMapIntensity = REFLECTED.gilt * k;
		lacquered.envMapIntensity = REFLECTED.wood * k;
		under.material.opacity = 1 - smooth(0, 0.3, up);
	};
	const works: Works = {
		start: () => {},
		stop: () => {},
		tick: () => false,
		dim: (share) => {
			dimmed = share;
			lit();
		},
		lifted: (share) => {
			up = share;
			lit();
		}
	};
	g.userData.works = works;

	// What hangs from the rim, at the front: the print, by its top edge and not quite straight,
	// and the clip over the two of them.
	const hung = new Group();
	hung.position.set(0, RIM.y, RIM.r);
	hung.rotation.x = HANG;
	const paper = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8 });
	const face = new MeshStandardMaterial({ map: photograph(), roughness: 0.4 });
	const print = mesh(
		new BoxGeometry(PHOTO.w, PHOTO.h, PHOTO.thick),
		[paper, paper, paper, paper, face, paper],
		0,
		0.004 - PHOTO.h / 2,
		PHOTO.thick / 2 + 0.0003
	);
	print.rotation.z = 0.05;
	hung.add(print);
	const clip = binderClip();
	clip.position.set(0, 0.001, -0.0005);
	hung.add(clip);
	g.add(hung);
	return g;
}

// While its design is being chosen, ?trophy=NAME in the address builds the one in
// trophy-options/NAME.ts in its place, on the dev server only. Such a file exports `build`, and
// `load` too if it has something to fetch first.
let option: (() => Group) | undefined;
export async function loadTrophyOption() {
	if (!import.meta.env.DEV) return;
	const name = new URLSearchParams(location.search).get('trophy');
	if (!name) return;
	const options = import.meta.glob<{ load?: () => Promise<void>; build: () => Group }>('./trophy-options/*.ts');
	const chosen = await options[`./trophy-options/${name}.ts`]?.();
	await chosen?.load?.();
	option = chosen?.build;
}

// It stands at the right-hand end of the shelf, where the books were, as far along as the
// tray's side lets its plinth go, and square to the shelf. The two tapes lie in front of it (see
// tapes.ts) and a little to its left, which hides most of its plinth and leaves the right-hand
// end of that showing round them, so it is as far back as clears them and no further: what is
// further back is further behind the skull's frill.
const TROPHY_AT = { x: 0.385, back: 0.571, yaw: 0 };

export const trophyPlacement: Placement = {
	id: 'trophy',
	shelf: 2,
	...TROPHY_AT,
	// Its front to the viewer, turned enough to show that the cup is round, and no more than
	// leaves the whole of the plate to be read.
	held: { pitch: 0.08, yaw: 0.12 },
	// And nearer than a thing of its size would be, for the plate's sake.
	near: 1.7,
	// It is lifted clear of the tapes before it comes forward, by no more than that needs: there
	// is not much room over it. And under the pointer it rocks where it stands, on the edges of
	// its plinth (see `foot`, where it is built), since it cannot come forward through them:
	// toward the skull and then away from it, which is the side it is left a little tipped to.
	over: STACKED + 0.008,
	wobble: 0.06,
	build: trophy
};

/** The design asked for in the address (see loadTrophyOption), built, if one was. */
export const trophyOption = () => option?.();
