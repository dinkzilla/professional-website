// The trophy as an award of cut crystal: a thick slab of clear optical glass with the moon etched
// into it, standing in a base of black glass that has the plate on its sloped front, and the
// photograph clipped to the slab's right-hand edge, over the part of it that has nothing etched.

import {
	BoxGeometry,
	BufferGeometry,
	CanvasTexture,
	DoubleSide,
	ExtrudeGeometry,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	Shape,
	Vector2
} from 'three';
import { mesh, smooth } from '../../parts.ts';
import type { Works } from '../../types.ts';
import { plate } from '../plate.ts';
import { PHOTO, SCALE, binderClip, photograph, printFace, surroundings } from '../trophy.ts';

// The kind of award that is ordered from a catalogue and comes in a box lined with satin: a slab
// of K9 crystal, this wide and this tall, and this thick, its top cut on a slant that `drop`s
// this far from its left end to its right. Every edge of it, front and back, is ground to a
// polished bevel `bevel` wide. It stands in a slot cut in the base, `sunk` deep, which is `slot`
// wider than it all round: its foot, and the bevels round its foot, are down in the slot.
const SLAB = { w: 0.13, h: 0.278, drop: 0.046, thick: 0.011, bevel: 0.002, sunk: 0.012, slot: 0.0016 };
// The base: a block of black glass, this wide, this deep and this tall, its front leaning back
// by `slope` (radians) so that the plate on it looks up a little at whoever reads it. Its front
// is `front` forward of the middle of where the trophy stands, which is where the front of the
// old plinth was, and every edge of it is ground off by `chamfer`.
const BASE = { w: 0.176, d: 0.11, h: 0.078, slope: 0.26, front: 0.098, chamfer: 0.0026 };
const back = BASE.front - BASE.d;
// How far the slope takes the top of the front back from its foot.
const leant = BASE.h * Math.tan(BASE.slope);
// The middle of the slab's thickness is this far forward, which leaves a ledge of the base's top
// in front of it and room behind it for the photograph to stand.
const SLAB_Z = BASE.front - leant - 0.031;

// The photograph is clipped flat to the front of the slab by its right-hand edge, which is `in`
// short of the slab's, its foot `up` clear of the base and the whole of it turned by `tilt`
// (radians), since nobody clips a thing on quite straight. The clip is on the slab's edge this far
// above the base. It is a small clip, and the glass is no thicker than a small one opens to: its
// lips are as far apart as the glass and the print are thick.
const CLIPPED = { in: 0.001, up: 0.03, tilt: 0.14, clip: 0.11 };
const SMALL_CLIP = {
	w: 0.03,
	h: 0.017,
	// Pushed well on: most of its depth is over the glass, and the glass's edge is near its spine.
	bite: 0.013,
	lip: (SLAB.thick + PHOTO.thick) / 2 + 0.0003,
	spine: 0.0083,
	wire: 0.0007,
	handle: 0.026
};

/** A convex outline, given anticlockwise, moved in by `by` all round. */
function inset(points: Vector2[], by: number) {
	const n = points.length;
	// Each side, moved in along its normal, as a point on it and its direction.
	const sides = points.map((p, i) => {
		const q = points[(i + 1) % n];
		const along = q.clone().sub(p).normalize();
		const inward = new Vector2(-along.y, along.x);
		return { at: p.clone().addScaledVector(inward, by), along };
	});
	// Each corner is where the two sides that meet at it meet again.
	return sides.map((side, i) => {
		const prev = sides[(i + n - 1) % n];
		const cross = prev.along.x * side.along.y - prev.along.y * side.along.x;
		const d = side.at.clone().sub(prev.at);
		const t = (d.x * side.along.y - d.y * side.along.x) / cross;
		return prev.at.clone().addScaledVector(prev.along, t);
	});
}

/** The same outline with each corner cut off `by` along both its sides. */
function chamfered(points: Vector2[], by: number) {
	const n = points.length;
	return points.flatMap((p, i) => {
		const before = points[(i + n - 1) % n];
		const after = points[(i + 1) % n];
		return [
			p.clone().addScaledVector(before.clone().sub(p).normalize(), by),
			p.clone().addScaledVector(after.clone().sub(p).normalize(), by)
		];
	});
}

/**
 * The base, standing on y = 0: its side view, drawn and then pushed out to its width. ExtrudeGeometry
 * bevels only the edges round the two ends, so the edges that run along it are cut in the outline.
 */
function baseGeometry() {
	const { w, h, chamfer } = BASE;
	// Across the outline is back to front, and up it is up.
	const side = [new Vector2(back, 0), new Vector2(BASE.front, 0), new Vector2(BASE.front - leant, h), new Vector2(back, h)];
	const outline = chamfered(inset(side, chamfer), chamfer * 0.8);
	const geometry = new ExtrudeGeometry(new Shape(outline), {
		depth: w - 2 * chamfer,
		bevelEnabled: true,
		bevelThickness: chamfer,
		bevelSize: chamfer,
		bevelSegments: 1
	});
	// Drawn with its length along z, and turned so that its length is across, its front forward.
	geometry.rotateY(-Math.PI / 2);
	geometry.computeBoundingBox();
	const box = geometry.boundingBox!;
	geometry.translate(-(box.min.x + box.max.x) / 2, 0, 0);
	return geometry;
}

/**
 * The slab, its foot on y = 0 and the middle of its thickness at z = 0: its face drawn, and pushed
 * out to its thickness with the bevels ground round both faces.
 */
function slabGeometry() {
	const { w, h, drop, thick, bevel } = SLAB;
	const x = w / 2 - bevel;
	const face = new Shape([new Vector2(-x, bevel), new Vector2(x, bevel), new Vector2(x, h - drop - bevel), new Vector2(-x, h - bevel)]);
	const geometry = new ExtrudeGeometry(face, {
		depth: thick - 2 * bevel,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelSegments: 1
	});
	geometry.translate(0, 0, -(thick - 2 * bevel) / 2);
	return geometry;
}

// What is etched in the slab, laid out in it: this much of its face, as far from its middle and
// from its foot, which is where the moon is and the rocket climbing to it.
const ETCHED = { w: 0.116, h: 0.227, y: 0.03 };
const MOON = { x: -0.024, y: 0.22, r: 0.034 };

/**
 * The etching: a laser-etched picture is a cloud of tiny fractures inside the glass, which are
 * white where there are many of them and clear where there are none, so it is drawn as how many
 * there are, in its transparency, and grained, which is how it looks close to. The moon is etched
 * as a ball: more of it toward its edge, which is where the eye looks through more of the ball. On
 * it are its seas, where there is less, and its craters. A rocket climbs to it from the lower
 * right, on a dotted line, among a few stars: it is beside the moon, to the right of it, where it
 * shows over the top of the photograph.
 */
function etching() {
	const PX = 6000; // per unit
	const canvas = document.createElement('canvas');
	const W = (canvas.width = Math.round(ETCHED.w * PX));
	const H = (canvas.height = Math.round(ETCHED.h * PX));
	const c = canvas.getContext('2d')!;
	// Where a point of the slab is on the picture.
	const X = (x: number) => (x + ETCHED.w / 2) * PX;
	const Y = (y: number) => (ETCHED.h - (y - ETCHED.y)) * PX;
	const mx = X(MOON.x);
	const my = Y(MOON.y);
	const R = MOON.r * PX;

	const ball = c.createRadialGradient(mx, my, 0, mx, my, R);
	for (let i = 0; i <= 10; i++) {
		const t = i / 10;
		ball.addColorStop(t, `rgba(255, 255, 255, ${0.5 + 0.45 * t ** 4})`);
	}
	c.fillStyle = ball;
	c.beginPath();
	c.arc(mx, my, R, 0, Math.PI * 2);
	c.fill();
	// The seas, roughly where they are on the moon as it is seen from here, as shares of its radius.
	c.save();
	c.beginPath();
	c.arc(mx, my, R, 0, Math.PI * 2);
	c.clip();
	c.globalCompositeOperation = 'destination-out';
	c.filter = `blur(${R * 0.05}px)`;
	for (const [x, y, rx, ry, turn, much] of [
		[-0.35, -0.38, 0.24, 0.17, 0.3, 0.55], // Imbrium
		[-0.55, 0.05, 0.3, 0.42, 0.1, 0.5], // Procellarum
		[0.05, -0.12, 0.17, 0.13, 0, 0.5], // Serenitatis
		[0.28, -0.08, 0.2, 0.16, 0.4, 0.5], // Tranquillitatis
		[0.55, -0.32, 0.11, 0.1, 0, 0.55], // Crisium
		[0.42, 0.22, 0.17, 0.12, -0.3, 0.45], // Fecunditatis
		[0.12, 0.32, 0.13, 0.11, 0, 0.4], // Nectaris
		[-0.3, 0.42, 0.18, 0.1, 0.2, 0.45], // Nubium
		[-0.05, -0.55, 0.22, 0.06, 0, 0.35] // Frigoris
	]) {
		c.fillStyle = `rgba(0, 0, 0, ${much})`;
		c.beginPath();
		c.ellipse(mx + x * R, my + y * R, rx * R, ry * R, turn, 0, Math.PI * 2);
		c.fill();
	}
	c.filter = 'none';
	// The craters: each a pale rim round a clearer floor.
	c.globalCompositeOperation = 'source-over';
	for (let i = 0; i < 40; i++) {
		const a = Math.random() * Math.PI * 2;
		const out = Math.sqrt(Math.random()) * 0.9;
		const x = mx + Math.cos(a) * out * R;
		const y = my + Math.sin(a) * out * R;
		const r = R * (0.015 + 0.05 * Math.random() ** 2);
		c.globalCompositeOperation = 'destination-out';
		c.fillStyle = 'rgba(0, 0, 0, 0.3)';
		c.beginPath();
		c.arc(x, y, r, 0, Math.PI * 2);
		c.fill();
		c.globalCompositeOperation = 'source-over';
		c.strokeStyle = 'rgba(255, 255, 255, 0.45)';
		c.lineWidth = Math.max(1.5, r * 0.25);
		c.stroke();
	}
	// Tycho, low down, and the rays that run out from it.
	const tx = mx - 0.12 * R;
	const ty = my + 0.68 * R;
	c.save();
	c.beginPath();
	c.arc(mx, my, R, 0, Math.PI * 2);
	c.clip();
	for (let i = 0; i < 14; i++) {
		const a = Math.random() * Math.PI * 2;
		const ray = c.createLinearGradient(tx, ty, tx + Math.cos(a) * R, ty + Math.sin(a) * R);
		ray.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
		ray.addColorStop(1, 'rgba(255, 255, 255, 0)');
		c.strokeStyle = ray;
		c.lineWidth = R * 0.012;
		c.beginPath();
		c.moveTo(tx, ty);
		c.lineTo(tx + Math.cos(a) * R * (0.5 + 0.7 * Math.random()), ty + Math.sin(a) * R * (0.5 + 0.7 * Math.random()));
		c.stroke();
	}
	c.restore();
	c.fillStyle = 'rgba(255, 255, 255, 0.8)';
	c.beginPath();
	c.arc(tx, ty, R * 0.035, 0, Math.PI * 2);
	c.fill();
	c.restore();
	// Its edge, which the laser goes round once more.
	c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
	c.lineWidth = R * 0.018;
	c.beginPath();
	c.arc(mx, my, R, 0, Math.PI * 2);
	c.stroke();

	// The rocket's path: a curve up from the lower right, round toward the moon's right-hand edge.
	// The rocket is most of the way along it, and the path behind it is dotted.
	const from = new Vector2(X(0.05), Y(0.06));
	const bend = new Vector2(X(0.058), Y(0.195));
	const to = new Vector2(X(MOON.x + MOON.r + 0.006), Y(MOON.y + 0.004));
	const point = (t: number) =>
		new Vector2(
			(1 - t) ** 2 * from.x + 2 * (1 - t) * t * bend.x + t ** 2 * to.x,
			(1 - t) ** 2 * from.y + 2 * (1 - t) * t * bend.y + t ** 2 * to.y
		);
	const AT = 0.72;
	c.fillStyle = 'rgba(255, 255, 255, 0.7)';
	for (let i = 0; i < 26; i++) {
		const t = (i / 26) * (AT - 0.06);
		const p = point(t);
		c.beginPath();
		c.arc(p.x, p.y, 2.2 + 2.2 * (t / AT), 0, Math.PI * 2);
		c.fill();
	}
	// The rocket itself, nose along the path: a body, its nose, two fins and a porthole, and a
	// flame behind it.
	const at = point(AT);
	const ahead = point(AT + 0.01).sub(at);
	const S = 0.0055 * PX;
	c.save();
	c.translate(at.x, at.y);
	c.rotate(Math.atan2(ahead.y, ahead.x) + Math.PI / 2);
	c.fillStyle = 'rgba(255, 255, 255, 0.85)';
	c.beginPath();
	c.moveTo(0, -2.2 * S);
	c.bezierCurveTo(0.75 * S, -1.4 * S, 0.65 * S, 0.6 * S, 0.45 * S, 1.1 * S);
	c.lineTo(-0.45 * S, 1.1 * S);
	c.bezierCurveTo(-0.65 * S, 0.6 * S, -0.75 * S, -1.4 * S, 0, -2.2 * S);
	c.fill();
	for (const side of [-1, 1]) {
		c.beginPath();
		c.moveTo(side * 0.5 * S, 0.2 * S);
		c.lineTo(side * 1.05 * S, 1.3 * S);
		c.lineTo(side * 0.4 * S, 1.05 * S);
		c.fill();
	}
	c.globalCompositeOperation = 'destination-out';
	c.beginPath();
	c.arc(0, -0.7 * S, 0.24 * S, 0, Math.PI * 2);
	c.fill();
	c.globalCompositeOperation = 'source-over';
	const flame = c.createLinearGradient(0, 1.1 * S, 0, 2.6 * S);
	flame.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
	flame.addColorStop(1, 'rgba(255, 255, 255, 0)');
	c.fillStyle = flame;
	c.beginPath();
	c.moveTo(-0.32 * S, 1.15 * S);
	c.quadraticCurveTo(0, 3 * S, 0.32 * S, 1.15 * S);
	c.fill();
	c.restore();
	// A few stars: four points each.
	for (const [x, y, size] of [
		[0.012, 0.178, 0.8],
		[0.046, 0.14, 0.6],
		[0.05, 0.224, 0.6],
		[0.024, 0.1, 0.5],
		[-0.035, 0.155, 0.45]
	]) {
		const s = 0.004 * size * PX;
		c.fillStyle = 'rgba(255, 255, 255, 0.8)';
		c.beginPath();
		c.moveTo(X(x), Y(y) - s);
		for (const [dx, dy] of [
			[0.18, -0.18],
			[1, 0],
			[0.18, 0.18],
			[0, 1],
			[-0.18, 0.18],
			[-1, 0],
			[-0.18, -0.18],
			[0, -1]
		]) {
			c.lineTo(X(x) + dx * s, Y(y) + dy * s);
		}
		c.fill();
	}

	// The grain: each point of it etched more or less than its neighbours.
	const picture = c.getImageData(0, 0, W, H);
	const d = picture.data;
	for (let i = 3; i < d.length; i += 4) {
		if (d[i]) d[i] = Math.min(255, d[i] * (0.6 + 0.7 * Math.random()));
	}
	c.putImageData(picture, 0, 0);
	const map = new CanvasTexture(canvas);
	map.anisotropy = 8;
	return map;
}

/**
 * The shade under the base, where it stands on the tray (as trophy.ts's `shade`, for a base that
 * is not square and not in the middle): darkest against it and gone a little way out.
 */
function shade(reach: number) {
	const PX = 64;
	const hw = BASE.w / 2;
	const hd = BASE.d / 2;
	const mid = (BASE.front + back) / 2;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = PX;
	const c = canvas.getContext('2d')!;
	const picture = c.createImageData(PX, PX);
	for (let j = 0; j < PX; j++) {
		for (let i = 0; i < PX; i++) {
			const x = Math.abs(((i + 0.5) / PX - 0.5) * 2 * (hw + reach)) - hw;
			const z = Math.abs(((j + 0.5) / PX - 0.5) * 2 * (hd + reach)) - hd;
			const out = Math.hypot(Math.max(x, 0), Math.max(z, 0));
			picture.data[(j * PX + i) * 4 + 3] = 255 * 0.7 * (1 - smooth(0, reach, out)) ** 2;
		}
	}
	c.putImageData(picture, 0, 0);
	const map = new CanvasTexture(canvas);
	const y = 0.0008;
	const ex = hw + reach;
	const ez = hd + reach;
	const flat = new BufferGeometry();
	flat.setAttribute('position', new Float32BufferAttribute([-ex, y, mid - ez, ex, y, mid - ez, -ex, y, mid + ez, ex, y, mid + ez], 3));
	flat.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
	flat.setIndex([0, 2, 1, 2, 3, 1]);
	const sheet = new Mesh(flat, new MeshBasicMaterial({ color: 0x000000, map, transparent: true, depthWrite: false }));
	sheet.raycast = () => {};
	return sheet;
}

export function build() {
	const g = new Group();
	g.scale.setScalar(SCALE);
	g.userData.foot = (BASE.w / 2) * SCALE;
	// Glass is mostly what it reflects and what is seen through it. What it reflects is the room as
	// trophy.ts draws it (see surroundings), this much of it when the room's lights are up; what is
	// seen through it is the room itself, bent by it.
	const REFLECTED = { crystal: 0.7, edge: 2.2, black: 0.9, clip: 2.2 };
	const room = surroundings();
	// The faces of the slab: K9 is very nearly colourless, but not quite, and the green in it
	// shows where the eye goes through more of it.
	const crystal = new MeshPhysicalMaterial({
		color: 0xffffff,
		roughness: 0.02,
		transmission: 1,
		thickness: SLAB.thick,
		ior: 1.52,
		dispersion: 0.25,
		attenuationColor: 0xd9f2e3,
		attenuationDistance: 0.25,
		specularIntensity: 1,
		envMap: room,
		envMapIntensity: REFLECTED.crystal
	});
	// Its edges and bevels: seen through, they look along the slab, the whole of its width, and so
	// are green. And a bevel throws back much more light than a face does, from inside the glass as
	// well as off it, which is what makes cut glass glitter: a polished face can only do it the
	// first way, so it is made to reflect as much as both.
	const edge = new MeshPhysicalMaterial({
		color: 0xffffff,
		roughness: 0.03,
		transmission: 1,
		thickness: SLAB.w,
		ior: 1.52,
		dispersion: 0.25,
		attenuationColor: 0xa8d8bc,
		attenuationDistance: 0.12,
		envMap: room,
		envMapIntensity: REFLECTED.edge
	});
	edge.specularColor.setScalar(4);
	const black = new MeshStandardMaterial({ color: 0x050506, roughness: 0.07, envMap: room, envMapIntensity: REFLECTED.black });


	const base = mesh(baseGeometry(), black);
	// What is seen through glass is the room drawn a second time, behind it, and drawing the room
	// is most of the work of a frame: it is drawn at half the size, which is sharp enough for what
	// is seen through a slab of glass. It is set when the base is drawn, which is before anything is
	// seen through the slab: the base is drawn in that picture of the room.
	base.onBeforeRender = (renderer) => {
		renderer.transmissionResolutionScale = 0.5;
	};
	g.add(base);
	// The plate, in the middle of the sloped front.
	const named = plate();
	named.position.set(0, BASE.h / 2, BASE.front - leant / 2);
	named.rotation.x = -BASE.slope;
	g.add(named);
	const under = shade(0.03);
	g.add(under);

	// The slot the slab stands in: the dark of it, which shows as a line round the slab's foot and
	// in the foot of the glass itself.
	const slot = new Mesh(
		new PlaneGeometry(SLAB.w + 2 * SLAB.slot, SLAB.thick + 2 * SLAB.slot).rotateX(-Math.PI / 2),
		new MeshBasicMaterial({ color: 0x000000 })
	);
	slot.position.set(0, BASE.h + 0.0003, SLAB_Z);
	slot.raycast = () => {};
	g.add(slot);
	// The slab, in its slot. Clear glass casts next to no shade, and none that a shadow map can draw.
	const slab = mesh(slabGeometry(), [crystal, edge], 0, BASE.h - SLAB.sunk, SLAB_Z);
	slab.castShadow = false;
	slab.receiveShadow = false;
	g.add(slab);
	// The etching is inside it, halfway through, where the laser put it. It is drawn with what is
	// behind the slab, so that it is seen through the glass and bent by it as the rest is.
	const frost = new MeshStandardMaterial({
		color: 0xeef2ef,
		map: etching(),
		roughness: 0.9,
		emissive: 0x2c302e,
		alphaToCoverage: true,
		side: DoubleSide
	});
	const etched = mesh(new PlaneGeometry(ETCHED.w, ETCHED.h), frost, 0, BASE.h - SLAB.sunk + ETCHED.y + ETCHED.h / 2, SLAB_Z);
	etched.castShadow = false;
	g.add(etched);

	// The photograph, flat on the front of the slab, and the clip over the two of them: its body
	// stands out from the slab's right-hand edge, and its handles past that.
	const paper = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8 });
	const face = new MeshStandardMaterial({ map: photograph(), roughness: 0.4 });
	const print = mesh(
		new BoxGeometry(PHOTO.w, PHOTO.h, PHOTO.thick),
		paper,
		SLAB.w / 2 - CLIPPED.in - PHOTO.w / 2,
		BASE.h + CLIPPED.up + PHOTO.h / 2,
		SLAB_Z + SLAB.thick / 2 + PHOTO.thick / 2 + 0.0002
	);
	print.rotation.z = CLIPPED.tilt;
	// Its face is a sheet of its own, which stands forward over the pouch in its bottom border.
	print.add(printFace(face, paper));
	g.add(print);
	// The clip's body is sprung steel under its blue lacquer, and has the sheen of it: it is given
	// the room to reflect, as the glass is, which costs nothing more to draw.
	const sprung = new MeshStandardMaterial({ color: 0x1f6dff, metalness: 0.6, roughness: 0.22, envMap: room, envMapIntensity: REFLECTED.clip });
	const clip = binderClip(SMALL_CLIP, sprung);
	clip.position.set(SLAB.w / 2 + 0.0004, BASE.h + CLIPPED.clip, SLAB_Z + PHOTO.thick / 2);
	clip.rotation.z = -Math.PI / 2;
	g.add(clip);

	// The room's lights go down while something is held, and what the trophy reflects goes down
	// with them, unless it is the trophy that is held. Its shade stays on the tray.
	let dimmed = 0;
	let up = 0;
	const lit = () => {
		const k = 1 - dimmed * (1 - up);
		crystal.envMapIntensity = REFLECTED.crystal * k;
		edge.envMapIntensity = REFLECTED.edge * k;
		black.envMapIntensity = REFLECTED.black * k;
		sprung.envMapIntensity = REFLECTED.clip * k;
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
	return g;
}
