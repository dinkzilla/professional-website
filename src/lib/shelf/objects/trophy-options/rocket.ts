// The trophy as a rocket: a hobby model rocket, the kind sold in a kit and built at a kitchen
// table, sprayed gold from a can and screwed down to a plinth from a trophy shop, which is what a
// hack-a-thon gives for its Moonshot Award when it makes its own. Its plate is the trophy's (see
// plate.ts), and so is the plinth, but for being lower: the rocket wants the height.

import {
	BoxGeometry,
	CanvasTexture,
	CylinderGeometry,
	ExtrudeGeometry,
	Group,
	LatheGeometry,
	MeshStandardMaterial,
	RepeatWrapping,
	Shape,
	Vector2,
	type Texture
} from 'three';
import { mesh, smooth } from '../../parts.ts';
import type { Works } from '../../types.ts';
import { plate } from '../plate.ts';
import { PHOTO, PLINTH, SCALE, block, photograph, shade, surroundings, wood } from '../trophy.ts';

// The plinth is the trophy's, as wide and with the same step and felt, but only this tall, which
// still has room on its front for the plate.
const BASE = { ...PLINTH, h: 0.082 };

// The rocket, in the same units as the plinth (two to the metre): a body tube of spirally wound
// card, `r` in radius and `long`, standing on end on the plinth, and a plastic nose cone on top of
// it, `nose` long. Kit tubes come in a few sizes, and this is a little fatter than the slimmest:
// a rocket about thirteen centimetres tall, a mini-motor kit. It stands to just under the height
// of the trophy it stands in for, which keeps the shelf's spacing.
const BODY = { r: 0.021, long: 0.19, nose: 0.075 };
// Its three fins are cut from balsa sheet, `thick`, and glued on at the foot of the tube, so that
// the rocket stands on them and the tube's end together. Each runs `root` up the tube, stands out
// `span` from it, and is `tip` tall at its outer edge: a clipped delta, swept back, its trailing
// edge flat on the plinth. They are sanded round at their edges, and a bead of glue runs either
// side of each where it meets the tube.
const FIN = { thick: 0.0048, root: 0.075, span: 0.042, tip: 0.028, sanded: 0.0014, bead: 0.0019 };
// The launch lug, which is the short paper straw that slides over the launch rod: this far out
// and this far in, and this long, and starting this far up.
const LUG = { out: 0.0042, in: 0.0033, long: 0.05, from: 0.085 };
// How the rocket is turned on its plinth (radians from square), and where round it each fin and
// the lug are, from the front and round to the right.
const TURNED = 0.15;
const FINS = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
const LUG_AT = (5 * Math.PI) / 3 + 0.12;

// The gold of the paint, which is a can of metallic spray: a warmer, duller gold than gilding,
// with a sheen rather than a shine.
const GOLD = 0xdeb158;

// The surface of the paint is drawn as heights, light for high and dark for low, at this many
// pixels to the unit, and turned into the way the surface faces (see relief).
const PX = 3900;

/** A canvas this many pixels across and up, grey all over, which is level. */
function level(W: number, H: number) {
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.fillStyle = 'rgb(128, 128, 128)';
	c.fillRect(0, 0, W, H);
	return { canvas, c };
}

/**
 * A soft round bump (or dent, if `by` is below nothing) at x, y, `r` across, drawn again a whole
 * width and height away wherever it runs off an edge, since the texture repeats.
 */
function bump(c: CanvasRenderingContext2D, x: number, y: number, r: number, by: number) {
	const { width: W, height: H } = c.canvas;
	const shade = by > 0 ? '255, 255, 255' : '0, 0, 0';
	for (const dx of [-W, 0, W]) {
		for (const dy of [-H, 0, H]) {
			const cx = x + dx;
			const cy = y + dy;
			if (cx + r < 0 || cx - r > W || cy + r < 0 || cy - r > H) continue;
			const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
			g.addColorStop(0, `rgba(${shade}, ${Math.abs(by)})`);
			g.addColorStop(1, `rgba(${shade}, 0)`);
			c.fillStyle = g;
			c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
		}
	}
}

/**
 * Orange peel: paint from a can does not dry quite flat, but in a fine dimpling all over, which
 * is what breaks up the light in it.
 */
function peel(c: CanvasRenderingContext2D) {
	const { width: W, height: H } = c.canvas;
	const n = (W * H) / 60;
	for (let i = 0; i < n; i++) {
		bump(c, Math.random() * W, Math.random() * H, 3 + Math.random() * 5, (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.1));
	}
}

/**
 * The way a surface faces, from its heights (see level): a normal map, which repeats both ways.
 * `steep` is how much a step from black to white in one pixel tips it.
 */
function relief(heights: HTMLCanvasElement, steep: number) {
	const { width: W, height: H } = heights;
	const from = heights.getContext('2d')!.getImageData(0, 0, W, H).data;
	const at = (i: number, j: number) => from[(((j + H) % H) * W + ((i + W) % W)) * 4] / 255;
	const { canvas, c } = level(W, H);
	const out = c.createImageData(W, H);
	for (let j = 0; j < H; j++) {
		for (let i = 0; i < W; i++) {
			// Across the canvas is across the texture, but down the canvas is down it, which is
			// the other way from the texture's up.
			const across = ((at(i + 1, j) - at(i - 1, j)) / 2) * steep;
			const up = ((at(i, j - 1) - at(i, j + 1)) / 2) * steep;
			const k = 1 / Math.hypot(across, up, 1);
			const p = (j * W + i) * 4;
			out.data[p] = 255 * (0.5 - 0.5 * across * k);
			out.data[p + 1] = 255 * (0.5 - 0.5 * up * k);
			out.data[p + 2] = 255 * (0.5 + 0.5 * k);
			out.data[p + 3] = 255;
		}
	}
	c.putImageData(out, 0, 0);
	const map = new CanvasTexture(canvas);
	map.wrapS = map.wrapT = RepeatWrapping;
	map.anisotropy = 8;
	return map;
}

/**
 * The paint on the body tube, all the way round it (across) and from its foot to its top (up).
 * Under the paint the spiral seam of the card still shows, as a fine groove winding up the tube,
 * since paint fills a groove and does not hide it. And where the paint went on too thick it has
 * run: a ridge down the tube, ending in a bead where it stopped.
 */
function tubeSurface() {
	const round = 2 * Math.PI * BODY.r;
	const W = 512;
	const H = Math.round((W * BODY.long) / round);
	const { canvas, c } = level(W, H);
	peel(c);
	// The seam: the strip of card goes round once in this far up the tube, so that its edge is a
	// line running across the whole width while it climbs that much.
	const PITCH = 0.088;
	const climb = (PITCH / BODY.long) * H;
	for (let from = -climb; from < H + climb; from += climb) {
		for (const dx of [-W, 0, W]) {
			c.beginPath();
			c.moveTo(dx, from);
			c.lineTo(dx + W, from - climb);
			c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
			c.lineWidth = 5;
			c.stroke();
			c.strokeStyle = 'rgba(0, 0, 0, 0.55)';
			c.lineWidth = 2;
			c.stroke();
		}
	}
	// The runs, as where round the tube (from the front, the way the fins are given), and from
	// how far up to how far up (shares of the tube's length). The first is from where the paint
	// gathered under the nose cone's edge.
	const runs = [
		[0.62, 0.985, 0.76],
		[-0.38, 0.47, 0.39],
		[2.3, 0.9, 0.8]
	];
	for (const [around, top, foot] of runs) {
		// The tube's texture starts at the back (see where it is built) and goes round the same way.
		const x = (((around + Math.PI) / (2 * Math.PI)) % 1) * W;
		const y0 = (1 - top) * H;
		const y1 = (1 - foot) * H;
		const STEPS = 60;
		for (let i = 0; i <= STEPS; i++) {
			const t = i / STEPS;
			// It is thin where it starts, and thickens as it goes, and wanders a little.
			bump(c, x + 2 * Math.sin(t * 5 + around), y0 + (y1 - y0) * t, 5 + 5 * t, 0.07);
		}
		bump(c, x + 2 * Math.sin(5 + around), y1, 13, 0.4);
		bump(c, x + 2 * Math.sin(5 + around), y1 + 3, 9, 0.3);
	}
	return relief(canvas, 3.5);
}

/**
 * The paint on a fin: orange peel, and the grain of the balsa under it, which sanding sealer and
 * paint never quite fill, running up the fin. It is laid on the fin by the unit, a tile of it to
 * every TILE.
 */
const TILE = 0.066;
function finSurface() {
	const S = Math.round(TILE * PX);
	const { canvas, c } = level(S, S);
	peel(c);
	for (let i = 0; i < 70; i++) {
		const x = Math.random() * S;
		const wander = 1 + Math.random() * 2;
		c.strokeStyle = `rgba(0, 0, 0, ${0.1 + 0.2 * Math.random()})`;
		c.lineWidth = 1 + Math.random() * 1.5;
		c.beginPath();
		for (let y = 0; y <= S; y += 8) {
			const along = x + wander * Math.sin((y / S) * Math.PI * 2 + i);
			if (y) c.lineTo(along, y);
			else c.moveTo(along, y);
		}
		c.stroke();
	}
	const map = relief(canvas, 3);
	map.repeat.set(1 / TILE, 1 / TILE);
	return map;
}

/** Orange peel and nothing else, as on the nose cone, which is moulded smooth. */
function plainSurface() {
	const S = 256;
	const { canvas, c } = level(S, S);
	peel(c);
	const map = relief(canvas, 3);
	// Round the cone the tile goes twice, which keeps the dimples near the size they are on the tube.
	map.repeat.set(2, 1);
	return map;
}

/**
 * One fin, its root along the tube (at x = 0, from y = 0 up) and standing out along x, its faces
 * to either side.
 */
function fin(material: MeshStandardMaterial) {
	const { root, span, tip, thick, sanded } = FIN;
	// Drawn smaller than it is by what sanding round its edges adds back to it all round.
	const s = sanded;
	const outline = new Shape([new Vector2(-s, s), new Vector2(span - s, s), new Vector2(span - s, tip - s), new Vector2(-s, root - s)]);
	const geometry = new ExtrudeGeometry(outline, {
		depth: thick - 2 * s,
		bevelEnabled: true,
		bevelThickness: s,
		bevelSize: s,
		bevelSegments: 3,
		curveSegments: 1
	});
	geometry.translate(0, 0, -(thick - 2 * s) / 2);
	return mesh(geometry, material);
}

/**
 * A bead of glue, `long`, standing on its foot: fattest along its middle and drawn out to nothing
 * at either end, where the finger that ran it along the joint lifted off.
 */
function bead(r: number, long: number, material: MeshStandardMaterial) {
	const STEPS = 16;
	const outline = Array.from({ length: STEPS + 1 }, (_, i) => {
		const t = i / STEPS;
		return new Vector2(r * Math.sqrt(smooth(0, 0.18, t) * smooth(1, 0.7, t)), t * long);
	});
	return mesh(new LatheGeometry(outline, 8), material);
}

/** The nose cone: a tangent ogive, as most kit cones are, its point rounded off. */
function noseCone(material: MeshStandardMaterial) {
	const { r, nose: L } = BODY;
	// The radius of the arc the ogive's side is cut from.
	const rho = (r * r + L * L) / (2 * r);
	const STEPS = 28;
	// Its foot is eased where it meets the tube, which leaves a fine dark line at the joint.
	const outline = [new Vector2(r * 0.975, 0), new Vector2(r, 0.0008)];
	for (let i = 1; i <= STEPS; i++) {
		// How far from the tip, which closes up faster near the tip than further down.
		const x = L * (1 - i / STEPS) ** 1.4;
		if (x < 0.0025) break;
		outline.push(new Vector2(Math.sqrt(rho * rho - (L - x) ** 2) + r - rho, L - x));
	}
	// The rounded point.
	for (const a of [0.35, 0.7, 1]) {
		const tip = 0.0014;
		outline.push(new Vector2(tip * Math.cos((a * Math.PI) / 2), L - tip + tip * Math.sin((a * Math.PI) / 2)));
	}
	outline[outline.length - 1].x = 0;
	return mesh(new LatheGeometry(outline, 48), material);
}

/** The lug: a short tube of paper, hollow, its ends cut square. */
function lug(material: MeshStandardMaterial) {
	const { out, in: inside, long } = LUG;
	const outline = [
		[inside, 0],
		[out, 0],
		[out, 0],
		[out, long],
		[out, long],
		[inside, long],
		[inside, long],
		[inside, 0]
	].map(([x, y]) => new Vector2(x, y));
	return mesh(new LatheGeometry(outline, 16), material);
}

export function build() {
	// Its front is the side the plate is on.
	const g = new Group();
	g.scale.setScalar(SCALE);
	// Half the width of what it stands on, as it is in the room: what it rocks on (see wobble).
	g.userData.foot = (BASE.w / 2 + BASE.out) * SCALE;
	// The paint is metallic and the wood lacquered, and both are given the room to reflect (see
	// surroundings): this much of it, when the room's lights are up.
	const REFLECTED = { paint: 1.3, wood: 0.4 };
	const room = surroundings();
	const painted = (normalMap?: Texture) =>
		new MeshStandardMaterial({ color: GOLD, metalness: 0.9, roughness: 0.3, envMap: room, envMapIntensity: REFLECTED.paint, normalMap: normalMap ?? null });
	const onTube = painted(tubeSurface());
	const onFins = painted(finSurface());
	const onNose = painted(plainSurface());
	const glued = painted();
	const paints = [onTube, onFins, onNose, glued];
	const lacquered = new MeshStandardMaterial({ map: wood(), roughness: 0.38, envMap: room, envMapIntensity: REFLECTED.wood });
	const felt = new MeshStandardMaterial({ color: 0x17181a, roughness: 1 });

	// The plinth: a pad of felt, set in from its edge, then the step, then the block.
	const { w, h, step, out, felt: pad } = BASE;
	g.add(mesh(new BoxGeometry(w + 2 * out - 0.008, pad, w + 2 * out - 0.008), felt, 0, pad / 2, 0));
	const lower = block(w + 2 * out, step, lacquered);
	lower.position.y = pad;
	g.add(lower);
	const upper = block(w, h - pad - step, lacquered);
	upper.position.y = pad + step;
	g.add(upper);
	const named = plate();
	named.position.set(0, pad + step + (h - pad - step) / 2, w / 2);
	g.add(named);
	const under = shade(0.03);
	g.add(under);

	// The rocket, screwed down through the plinth into the middle of its foot.
	const rocket = new Group();
	rocket.position.y = h;
	rocket.rotation.y = TURNED;
	g.add(rocket);
	// The tube is open at both ends, and its texture starts at its back, so that where the texture
	// meets itself is out of sight.
	const tube = mesh(new CylinderGeometry(BODY.r, BODY.r, BODY.long, 64, 1, true, Math.PI), onTube, 0, BODY.long / 2, 0);
	rocket.add(tube);
	// The cone's shoulder, which is inside the tube's top, and shows only in the line at the joint.
	rocket.add(mesh(new CylinderGeometry(BODY.r - 0.0009, BODY.r - 0.0009, 0.008, 48), glued, 0, BODY.long - 0.0035, 0));
	const cone = noseCone(onNose);
	cone.position.y = BODY.long + 0.0004;
	rocket.add(cone);
	// The fins, each with its two beads of glue. A fin stands out along x, and a turn about the
	// upright that takes the front round to `a` takes x a quarter turn further, so it is turned a
	// quarter less.
	for (const a of FINS) {
		const at = new Group();
		at.rotation.y = a - Math.PI / 2;
		const one = fin(onFins);
		one.position.x = BODY.r - 0.0008;
		at.add(one);
		for (const side of [-1, 1]) {
			const glue = bead(FIN.bead * (0.85 + 0.3 * Math.random()), FIN.root * 0.96, glued);
			glue.position.set(BODY.r + FIN.bead * 0.2, 0, side * (FIN.thick / 2 + FIN.bead * 0.2));
			at.add(glue);
		}
		rocket.add(at);
	}
	const straw = new Group();
	straw.rotation.y = LUG_AT - Math.PI / 2;
	straw.add(lug(glued));
	straw.children[0].position.set(BODY.r + LUG.out - 0.0006, LUG.from, 0);
	rocket.add(straw);

	// The photograph is stuck to the back of the plinth by its foot, with two strips of masking tape
	// over the top of the plinth, so that it stands up behind the rocket. It is put to the right of
	// the rocket, away from the skull, so that the rocket hides little of it, and not quite
	// straight. It is held on as far up its white border as leaves the picture clear of the plinth.
	const paper = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8 });
	const face = new MeshStandardMaterial({ map: photograph(), roughness: 0.4 });
	const stuck = new Group();
	stuck.position.set(0.034, h - PHOTO.bottom - 0.004, -w / 2 - 0.0002);
	stuck.rotation.z = -0.03;
	stuck.add(mesh(new BoxGeometry(PHOTO.w, PHOTO.h, PHOTO.thick), [paper, paper, paper, paper, face, paper], 0, PHOTO.h / 2, -PHOTO.thick / 2));
	g.add(stuck);
	const tape = new MeshStandardMaterial({ color: 0xd9cba4, roughness: 0.85 });
	const TAPE = { w: 0.017, up: 0.012, over: 0.013, thick: 0.0003 };
	for (const [x, turn] of [
		[0.034 - 0.037, 0.06],
		[0.034 + 0.036, -0.04]
	]) {
		const strip = new Group();
		strip.position.set(x, h, -w / 2);
		strip.rotation.y = turn;
		// Down the face of the print, and forward over the plinth's top.
		strip.add(mesh(new BoxGeometry(TAPE.w, TAPE.up, TAPE.thick), tape, 0, TAPE.up / 2 - 0.0002, TAPE.thick / 2));
		strip.add(mesh(new BoxGeometry(TAPE.w, TAPE.thick, TAPE.over), tape, 0, TAPE.thick / 2, TAPE.over / 2));
		g.add(strip);
	}

	// The room's lights go down while something is held, and what the trophy reflects goes down
	// with them, unless it is the trophy that is held. Its shade stays on the tray: it fades as
	// the trophy is lifted off it.
	let dimmed = 0;
	let up = 0;
	const lit = () => {
		const k = 1 - dimmed * (1 - up);
		for (const m of paints) m.envMapIntensity = REFLECTED.paint * k;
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
	return g;
}
