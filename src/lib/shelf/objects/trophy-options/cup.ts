// The trophy as a cup still, but as the cup a trophy shop would actually sell for it: a small
// two-handled loving cup of gilded brass. Its bowl is spun, as the real thing is, so it is
// turned here on a lathe, a little out of true; its handles are cast, solid and flat-sided, and
// each is soldered to the bowl through a broad pad at either end. It stands on the trophy's
// plinth, which has the plate on its front (see plate.ts). The photograph from the day has been
// stood up in it at the back, as anyone would, where it shows over the rim and hides nothing.

import {
	BoxGeometry,
	BufferGeometry,
	CanvasTexture,
	Float32BufferAttribute,
	Group,
	LatheGeometry,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	SplineCurve,
	Vector2,
	Vector3,
	type Material
} from 'three';
import { mesh, smooth } from '../../parts.ts';
import type { Works } from '../../types.ts';
import { plate } from '../plate.ts';
import { PHOTO, PLINTH, SCALE, block, photograph, shade, surroundings, wood } from '../trophy.ts';

// The cup's outline, as how far out it is at each height above the plinth, in curves that meet
// at a crease (see turned). A loving cup is mostly bowl: a low spreading foot, a bead, a short
// neck, and then a deep bowl, round at the bottom and nearly straight in the side, with a reeded
// band round it at a third of its height and a rim that flares a little and is rolled over at
// the top. It is about thirteen centimetres tall and seven across the bowl.
const OUTSIDE = [
	[
		[0.042, 0],
		[0.042, 0.003]
	],
	[
		[0.042, 0.003],
		[0.0398, 0.0048]
	],
	[
		[0.0398, 0.0048],
		[0.0375, 0.0052]
	],
	[
		[0.0375, 0.0052],
		[0.036, 0.0085],
		[0.029, 0.0135],
		[0.02, 0.0185],
		[0.0145, 0.025]
	],
	[
		[0.0145, 0.025],
		[0.0172, 0.027],
		[0.0145, 0.029]
	],
	[
		[0.0145, 0.029],
		[0.0112, 0.0325],
		[0.0108, 0.0355],
		[0.0125, 0.038]
	],
	[
		[0.0125, 0.038],
		[0.0156, 0.0393],
		[0.0125, 0.0405]
	],
	[
		[0.0125, 0.0405],
		[0.022, 0.0418],
		[0.036, 0.0445],
		[0.05, 0.0505],
		[0.06, 0.059],
		[0.0655, 0.069],
		[0.0678, 0.08],
		[0.0684, 0.09]
	],
	// The band: a step out, two beads, and a step back in.
	[
		[0.0684, 0.09],
		[0.0702, 0.0912]
	],
	[
		[0.0702, 0.0912],
		[0.0712, 0.0935],
		[0.0702, 0.0958]
	],
	[
		[0.0702, 0.0958],
		[0.0712, 0.098],
		[0.0702, 0.1003]
	],
	[
		[0.0702, 0.1003],
		[0.0686, 0.1015]
	],
	[
		[0.0686, 0.1015],
		[0.069, 0.115],
		[0.0698, 0.13],
		[0.0712, 0.143],
		[0.0732, 0.153]
	],
	[
		[0.0732, 0.153],
		[0.0752, 0.1552],
		[0.0759, 0.1578],
		[0.0752, 0.1604],
		[0.0734, 0.1612]
	]
];
// The inside of the bowl, from the rim down to the middle: the metal is a millimetre or so thick.
const HOLLOW = [
	[
		[0.0734, 0.1612],
		[0.0716, 0.1595]
	],
	[
		[0.0716, 0.1595],
		[0.0712, 0.153],
		[0.0695, 0.143],
		[0.0683, 0.13],
		[0.0675, 0.115],
		[0.067, 0.1],
		[0.0668, 0.09],
		[0.066, 0.08],
		[0.0635, 0.069],
		[0.0575, 0.0595],
		[0.047, 0.052],
		[0.032, 0.0475],
		[0.016, 0.0458],
		[0, 0.0455]
	]
];
const raised = ([r, y]: number[]) => new Vector2(r, PLINTH.h + y);
/** The points of an outline given as curves: each curve's ends are kept, so the last point of one is the first of the next, twice, which is what makes a crease of it. */
const turned = (curves: number[][][]) =>
	curves.flatMap((curve) => (curve.length > 2 ? new SplineCurve(curve.map(raised)).getPoints(curve.length * 6) : curve.map(raised)));
const outside = turned(OUTSIDE);

// The side of the bowl only, between where it leaves the neck and where the rim flares: what the
// handles are fixed to.
const side = outside.filter((at) => at.y > PLINTH.h + 0.05 && at.y < PLINTH.h + 0.153);
/** How far out the bowl is at a height above the shelf, on its side. */
function bowlAt(y: number) {
	for (let i = 1; i < side.length; i++) {
		const [a, b] = [side[i - 1], side[i]];
		if (y <= b.y && b.y > a.y) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
	}
	return side[side.length - 1].x;
}

// A handle, in the plane through the cup's axis and out to the right: the line of its middle,
// as how far out and how high. It springs level from a pad on the bowl below the rim, rises a
// little, goes over and down in a C, and comes back in level to a second, smaller pad above the
// foot. Its ends, which are in the pads, are added where it is made.
const HANDLE = [
	[0.0775, 0.1375],
	[0.0845, 0.1425],
	[0.0915, 0.1445],
	[0.097, 0.141],
	[0.0998, 0.1335],
	[0.0995, 0.122],
	[0.0962, 0.109],
	[0.0905, 0.097],
	[0.0835, 0.0868],
	[0.0765, 0.0795]
];
// Where its two ends meet the bowl, above the plinth.
const SPRING = { top: 0.137, foot: 0.0752 };
// How it is cast. Seen from in front it is `stroke` wide, and from the side it is `thick`; both
// are more where it springs from the bowl, by `top` at the top and by `foot` at the foot. Its
// section is a squared oval, flat on its faces and round at its edges, and down the middle of
// each face runs a raised rib, `rib` proud: the pattern a trophy maker's handles all have some of.
const CAST = {
	stroke: 0.0092,
	thick: 0.0068,
	top: { stroke: 0.0105, thick: 0.0032 },
	foot: { stroke: 0.0045, thick: 0.0018 },
	square: 3,
	rib: 0.0006
};
// The pads it is soldered on by, which are part of the casting: shapes lying on the bowl, this
// far across it either side, and this far above and below where the handle meets them, and
// `thick` proud of it. The top one is a shield, pointed at the bottom; the foot one is round. A
// bead runs round each inside its edge.
const PADS = [
	{ y: SPRING.top, across: 0.0105, above: 0.0105, below: 0.0135, point: 0.6, thick: 0.0017 },
	{ y: SPRING.foot, across: 0.0078, above: 0.0078, below: 0.0078, point: 0, thick: 0.0015 }
];

// The gilding: the colour of gold, a little paler than pure gold, as gilded brass is, under the
// clear lacquer a trophy is finished with so that it does not need polishing.
const GILT = 0xf3d08a;

/**
 * One handle, on the right: a strap swept along HANDLE, its section a squared oval (see CAST).
 * The left one is this one turned round.
 */
function handle(material: Material) {
	const ALONG = 90;
	const ROUND = 32;
	const top = bowlAt(PLINTH.h + SPRING.top);
	const foot = bowlAt(PLINTH.h + SPRING.foot);
	// Its ends are inside the pads, and level, so that where it widens to meet them it widens up
	// and down the bowl and not into it.
	const line = new SplineCurve(
		[[top + 0.0008, SPRING.top], [top + 0.004, SPRING.top], ...HANDLE, [foot + 0.004, SPRING.foot], [foot + 0.0008, SPRING.foot]].map(raised)
	);
	const power = (x: number) => Math.sign(x) * Math.abs(x) ** (2 / CAST.square);
	const positions: number[] = [];
	const indices: number[] = [];
	for (let i = 0; i <= ALONG; i++) {
		const t = i / ALONG;
		const at = line.getPointAt(t);
		const along = line.getTangentAt(t);
		const stroke = CAST.stroke + CAST.top.stroke * (1 - t) ** 5 + CAST.foot.stroke * t ** 5;
		const thick = CAST.thick + CAST.top.thick * (1 - t) ** 4 + CAST.foot.thick * t ** 4;
		for (let j = 0; j < ROUND; j++) {
			const a = (j / ROUND) * Math.PI * 2;
			const through = (stroke / 2) * power(Math.cos(a));
			// The rib is highest in the middle of the face and gone well short of its edges.
			const rib = CAST.rib * Math.max(0, 1 - (power(Math.cos(a)) / 0.38) ** 2) ** 2;
			const across = (thick / 2) * power(Math.sin(a)) + Math.sign(Math.sin(a)) * rib;
			positions.push(at.x + along.y * through, at.y - along.x * through, across);
		}
	}
	for (let i = 0; i < ALONG; i++) {
		for (let j = 0; j < ROUND; j++) {
			const p = i * ROUND + j;
			const q = i * ROUND + ((j + 1) % ROUND);
			indices.push(p, p + ROUND, q, q, p + ROUND, q + ROUND);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return mesh(geometry, material);
}

/**
 * A pad of a handle, on the right of the bowl (see PADS). It is made as a sheet laid over the bowl
 * and raised from it where the pad is: a grid, each point of which stands as far off the bowl as
 * the pad is thick there, and a little into it where there is no pad, which hides it.
 */
function pad(of: (typeof PADS)[number], material: Material) {
	const N = 64;
	const EDGE = 0.0011; // how far in from its edge the pad is rounded over
	const BEAD = { in: 0.0017, wide: 0.0006, proud: 0.00035 };
	const margin = 0.002;
	const tall = of.above + of.below;
	const positions: number[] = [];
	const indices: number[] = [];
	for (let j = 0; j <= N; j++) {
		const v = -of.below - margin + ((tall + 2 * margin) * j) / N;
		const y = PLINTH.h + of.y + v;
		const r = bowlAt(y);
		for (let i = 0; i <= N; i++) {
			const u = (2 * (of.across + margin) * i) / N - of.across - margin;
			// How far inside the pad's edge this is, near enough: the shape is a squared oval,
			// narrowed toward its foot to a point if it has one.
			const half = v < 0 ? of.below : of.above;
			const narrowed = v < 0 ? 1 - of.point * (-v / of.below) ** 1.5 : 1;
			const across = of.across * narrowed;
			const f = ((Math.abs(u) / across) ** 3 + (Math.abs(v) / half) ** 3) ** (1 / 3);
			const inside = (1 - f) * Math.min(across, half);
			let h: number;
			if (inside > 0) {
				const k = Math.min(1, inside / EDGE);
				h = of.thick * Math.sqrt(1 - (1 - k) ** 2);
				h += BEAD.proud * Math.max(0, 1 - ((inside - BEAD.in) / BEAD.wide) ** 2) ** 2;
			} else {
				h = Math.max(-0.0008, inside * 3);
			}
			const turn = u / r;
			positions.push((r + h) * Math.cos(turn), y, (r + h) * Math.sin(turn));
		}
	}
	for (let j = 0; j < N; j++) {
		for (let i = 0; i < N; i++) {
			const p = j * (N + 1) + i;
			indices.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return mesh(geometry, material);
}

/**
 * The bowl's surface is not quite true, as a spun bowl never is: the lathe leaves faint rings, and
 * the metal is a little wavy round about. Only the way the surface faces is disturbed, which is
 * all that shows in what it reflects. Each disturbance goes a whole number of times round, so
 * that it meets itself.
 */
function untrue(geometry: BufferGeometry) {
	const at = geometry.attributes.position;
	const normal = geometry.attributes.normal;
	const n = new Vector3();
	for (let i = 0; i < at.count; i++) {
		const x = at.getX(i);
		const y = at.getY(i);
		const z = at.getZ(i);
		const round = Math.atan2(x, z);
		n.fromBufferAttribute(normal, i);
		const lean = 0.012 * Math.sin(3 * round + 70 * y) + 0.007 * Math.sin(7 * round - 140 * y + 1.3);
		const ring = 0.01 * Math.sin(y * 900) + 0.006 * Math.sin(y * 2300 + 0.4);
		n.x += lean * Math.cos(round);
		n.z -= lean * Math.sin(round);
		n.y += ring;
		n.normalize();
		normal.setXYZ(i, n.x, n.y, n.z);
	}
}

/**
 * How rough the bowl's surface is, across it the way round and up it along the outline: mostly
 * polished, with the faint lines the polishing leaves going round, and a few smudges where it has
 * been handled, which are duller. Grey for its share of the material's roughness.
 */
function handled() {
	const W = 256;
	const H = 1024;
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.fillStyle = 'rgb(110, 110, 110)';
	c.fillRect(0, 0, W, H);
	for (let i = 0; i < 260; i++) {
		const grey = Math.random() < 0.5 ? 150 : 80;
		c.fillStyle = `rgba(${grey}, ${grey}, ${grey}, ${0.15 + 0.25 * Math.random()})`;
		c.fillRect(0, Math.random() * H, W, 1 + Math.random() * 1.5);
	}
	// The smudges are where it was held: toward the front, on the bowl.
	for (let i = 0; i < 7; i++) {
		const x = W * (0.3 + 0.4 * Math.random());
		const y = H * (0.42 + 0.2 * Math.random());
		const r = 6 + 10 * Math.random();
		const blot = c.createRadialGradient(x, y, 0, x, y, r);
		blot.addColorStop(0, 'rgba(230, 230, 230, 0.55)');
		blot.addColorStop(1, 'rgba(230, 230, 230, 0)');
		c.fillStyle = blot;
		c.save();
		c.translate(x, y);
		c.scale(1, 2.5);
		c.translate(-x, -y);
		c.fillRect(x - r, y - r, 2 * r, 2 * r);
		c.restore();
	}
	return new CanvasTexture(canvas);
}

// The photograph is stood up in the bowl, at the back, its face to the front. It is nearly as
// wide as the bowl, so it goes in only as far as its corners let it, which is to about here above
// the plinth, and that far forward of the bowl's back wall; and it leans back, against the wall
// near the rim, by this much (radians).
const STOOD = { y: 0.078, z: -0.0356, lean: 0.07 };

export function build() {
	// Its front is the side the plate is on.
	const g = new Group();
	g.scale.setScalar(SCALE);
	g.userData.foot = (PLINTH.w / 2 + PLINTH.out) * SCALE;
	// The gilding and the lacquered wood are given the room to reflect (see surroundings). The
	// bowl is spun and polished and the handles are cast, which leaves them a little less bright.
	const REFLECTED = { gilt: 1.6, wood: 0.4 };
	const room = surroundings();
	const lacquer = { clearcoat: 0.6, clearcoatRoughness: 0.05, envMap: room, envMapIntensity: REFLECTED.gilt };
	const spun = new MeshPhysicalMaterial({ color: GILT, metalness: 1, roughness: 0.26, roughnessMap: handled(), ...lacquer });
	const cast = new MeshPhysicalMaterial({ color: GILT, metalness: 1, roughness: 0.22, ...lacquer });
	const lacquered = new MeshStandardMaterial({ map: wood(), roughness: 0.38, envMap: room, envMapIntensity: REFLECTED.wood });
	const felt = new MeshStandardMaterial({ color: 0x17181a, roughness: 1 });

	// The plinth, as the trophy's: a pad of felt, then the step, then the block, with the plate in
	// the middle of its front.
	const { w, h, step, out, felt: under } = PLINTH;
	g.add(mesh(new BoxGeometry(w + 2 * out - 0.008, under, w + 2 * out - 0.008), felt, 0, under / 2, 0));
	const lower = block(w + 2 * out, step, lacquered);
	lower.position.y = under;
	g.add(lower);
	const upper = block(w, h - under - step, lacquered);
	upper.position.y = under + step;
	g.add(upper);
	const named = plate();
	named.position.set(0, under + step + (h - under - step) / 2, w / 2);
	g.add(named);
	const shadow = shade(0.03);
	g.add(shadow);

	// The cup, turned with its seam at the back, and its handles and their pads either side.
	const bowl = new LatheGeometry([...outside, ...turned(HOLLOW)], 128, Math.PI);
	untrue(bowl);
	g.add(mesh(bowl, spun));
	for (const turn of [0, Math.PI]) {
		const fixed = new Group();
		fixed.add(handle(cast));
		for (const of of PADS) fixed.add(pad(of, cast));
		fixed.rotation.y = turn;
		g.add(fixed);
	}

	// The photograph, stood in the bowl.
	const paper = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8 });
	const face = new MeshStandardMaterial({ map: photograph(), roughness: 0.4 });
	const print = mesh(new BoxGeometry(PHOTO.w, PHOTO.h, PHOTO.thick), [paper, paper, paper, paper, face, paper], 0, PHOTO.h / 2, -PHOTO.thick / 2);
	const stood = new Group();
	stood.position.set(0, h + STOOD.y, STOOD.z);
	stood.rotation.x = -STOOD.lean;
	stood.add(print);
	g.add(stood);

	// The room's lights go down while something is held, and what the trophy reflects goes down
	// with them, unless it is the trophy that is held. Its shade fades as it is lifted.
	let dimmed = 0;
	let up = 0;
	const lit = () => {
		const k = 1 - dimmed * (1 - up);
		spun.envMapIntensity = cast.envMapIntensity = REFLECTED.gilt * k;
		lacquered.envMapIntensity = REFLECTED.wood * k;
		shadow.material.opacity = 1 - smooth(0, 0.3, up);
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
	return g;
}
