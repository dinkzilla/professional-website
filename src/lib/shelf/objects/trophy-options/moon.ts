// The Moonshot Award as a moon: a cast of the moon, painted, sitting in a brass cup on a short
// brass stem, which is screwed to the same lacquered plinth, with the same plate on its front, as
// the cup had (see trophy.ts). The photograph is propped against the stem, under the moon.

import {
	BoxGeometry,
	Group,
	LatheGeometry,
	MeshStandardMaterial,
	SphereGeometry,
	SplineCurve,
	SRGBColorSpace,
	TextureLoader,
	Vector2,
	type Texture
} from 'three';
import { mesh, printed, smooth } from '../../parts.ts';
import type { Works } from '../../types.ts';
import { plate } from '../plate.ts';
import { block, photograph, PHOTO, PLINTH, SCALE, shade, surroundings, wood } from '../trophy.ts';
import moonColour from './moon/moon-colour.webp';
import moonNormal from './moon/moon-normal.webp';
import moonHeight from './moon/moon-height.webp';

// The moon is cast from NASA's maps of the real one (the CGI Moon Kit; see
// model-originals/trophy/options/moon), as the moons sold for desks are: its colour is the
// colour of the real one, as a painter would match it in greys, with a darker wash left in the
// craters and the rims dry-brushed paler; its relief is the real relief, made this many times as
// high as it is, so that a thing this size has any. The heights map from `low` to `high` km over
// its range, and are `mean` of the way up that on average: that is where the cast's surface is.
const RELIEF = { lift: 3, low: -8.8785, high: 10.504, mean: 0.4313, moon: 1737.4 };
// Its radius, and how much of its slope the light is shown: more than the relief has, because
// the light it is seen in is dim and from the front, and a painted cast's craters are sharper
// edged than they would be if they were only the maps' heights made higher.
const MOON = { r: 0.076, slope: 5 };

// The stand: a brass cup turned on a stem, screwed down through a flanged foot. The moon sits in
// the cup, on its rim, which is `cup` across inside: so its middle is above the rim by as much as
// that leaves of its radius. Its top is as high as the cup's trophy was.
const CUP = 0.024;
const TOP = 0.348;
const CENTRE = TOP - MOON.r - RELIEF.lift * ((RELIEF.high - RELIEF.low) / RELIEF.moon) * MOON.r * (1 - RELIEF.mean);
const RIM = CENTRE - Math.sqrt(MOON.r ** 2 - CUP ** 2) - PLINTH.h;
// The stand's outline, as how far out it is at each height above the plinth: the edge of the
// foot, a chamfer, the dome of the foot, a bead, the stem, a collar, and the cup, whose rim is
// rolled over and whose hollow runs down to the middle. Each curve's ends are kept, which makes a
// crease where one meets the next.
const STAND = [
	[
		[0.026, 0],
		[0.026, 0.0026]
	],
	[
		[0.026, 0.0026],
		[0.0245, 0.0038]
	],
	[
		[0.0245, 0.0038],
		[0.02, 0.0052],
		[0.0135, 0.0074],
		[0.0098, 0.0102]
	],
	[
		[0.0098, 0.0102],
		[0.0112, 0.0118],
		[0.0088, 0.0136]
	],
	[
		[0.0088, 0.0136],
		[0.0068, 0.019],
		[0.0062, 0.04],
		[0.0066, RIM - 0.03]
	],
	[
		[0.0066, RIM - 0.03],
		[0.0092, RIM - 0.0278],
		[0.0072, RIM - 0.0255]
	],
	[
		[0.0072, RIM - 0.0255],
		[0.011, RIM - 0.021],
		[0.018, RIM - 0.0135],
		[0.0232, RIM - 0.006],
		[0.0252, RIM - 0.001]
	],
	[
		[0.0252, RIM - 0.001],
		[0.0258, RIM + 0.0004],
		[0.025, RIM + 0.0012],
		[CUP, RIM]
	],
	[
		[CUP, RIM],
		[0.02, RIM - 0.0045],
		[0.011, RIM - 0.0085],
		[0, RIM - 0.0095]
	]
];
const raised = ([r, y]: number[]) => new Vector2(r, PLINTH.h + y);
const turned = (curves: number[][][]) =>
	curves.flatMap((curve) => (curve.length > 2 ? new SplineCurve(curve.map(raised)).getPoints(curve.length * 5) : curve.map(raised)));
const stand = turned(STAND);

// The photograph is a landscape one: the print stood on its long edge on the plinth, a little in
// from the front and off to one side, and leaned back against the stand until it rests on what
// it meets first, which is the underside of the moon.
const PROPPED = { from: 0.081, aside: 0.008, yaw: -0.05 };

/** How far back (radians) the print leans: as far as it goes before it touches the moon or the cup. */
function leaning() {
	const tall = PHOTO.w;
	const thick = PHOTO.thick;
	// In the plane up the middle of the trophy, front to back: height and how far forward.
	const touches = (lean: number) => {
		const up = [Math.cos(lean), -Math.sin(lean)];
		const out = [Math.sin(lean), Math.cos(lean)];
		// How far a point is along the print from its foot, and in front of its face.
		const along = (y: number, z: number) => (y - PLINTH.h) * up[0] + (z - PROPPED.from) * up[1];
		const before = (y: number, z: number) => (y - PLINTH.h) * out[0] + (z - PROPPED.from) * out[1];
		const reach = MOON.r + 0.0015 + thick;
		const s = Math.min(tall, Math.max(0, along(CENTRE, 0)));
		const y = PLINTH.h + s * up[0];
		const z = PROPPED.from + s * up[1];
		if (Math.hypot(y - CENTRE, z) < reach) return true;
		return stand.some((p) => {
			const s = along(p.y, p.x);
			return s > 0 && s < tall && before(p.y, p.x) > -thick;
		});
	};
	let lean = 0;
	while (lean < 1.2 && !touches(lean + 0.002)) lean += 0.002;
	return lean;
}

/**
 * The print's face, turned for a landscape photograph: the paper is the same, its deep border
 * now down one side, and the picture is drawn across it, cropped from the middle of the one
 * photograph gives to fit.
 */
function landscape() {
	const portrait = photograph().image as HTMLCanvasElement;
	const canvas = document.createElement('canvas');
	canvas.width = portrait.width;
	canvas.height = portrait.height;
	const c = canvas.getContext('2d')!;
	c.drawImage(portrait, 0, 0);
	const PX = canvas.width / PHOTO.w;
	const x = PHOTO.edge * PX;
	const y = PHOTO.top * PX;
	const w = canvas.width - 2 * x;
	const h = canvas.height - y - PHOTO.bottom * PX;
	// Drawn so that it is upright once the print is turned on its side, with its deep border to
	// the right.
	const kept = (w * w) / h;
	c.save();
	c.translate(x + w / 2, y + h / 2);
	c.rotate(Math.PI / 2);
	c.drawImage(portrait, x, y + (h - kept) / 2, w, kept, -h / 2, -w / 2, h, w);
	c.restore();
	return printed(canvas);
}

// The maps, once fetched. Without them the moon is a plain grey ball.
let maps: { colour: Texture; normal: Texture; height: Texture } | undefined;

export async function load() {
	const textures = new TextureLoader();
	try {
		const [colour, normal, height] = await Promise.all([moonColour, moonNormal, moonHeight].map((url) => textures.loadAsync(url)));
		colour.colorSpace = SRGBColorSpace;
		colour.anisotropy = 8;
		normal.anisotropy = 8;
		maps = { colour, normal, height };
	} catch {
		// The plain ball will do.
	}
}

export function build() {
	const g = new Group();
	g.scale.setScalar(SCALE);
	g.userData.foot = (PLINTH.w / 2 + PLINTH.out) * SCALE;
	// As the cup's were: the brass and the lacquer reflect the room (see surroundings), and the
	// paint on the moon a little of it, as a satin paint does.
	const REFLECTED = { brass: 1.4, wood: 0.4, paint: 0.6 };
	const room = surroundings();
	// Brass that has been lacquered and has dulled a little under it: not the bright yellow of gilt.
	const brass = new MeshStandardMaterial({ color: 0xc9a872, roughness: 0.34, metalness: 1, envMap: room, envMapIntensity: REFLECTED.brass });
	const lacquered = new MeshStandardMaterial({ map: wood(), roughness: 0.38, envMap: room, envMapIntensity: REFLECTED.wood });
	const felt = new MeshStandardMaterial({ color: 0x17181a, roughness: 1 });
	const range = ((RELIEF.high - RELIEF.low) / RELIEF.moon) * MOON.r * RELIEF.lift;
	const paint = new MeshStandardMaterial({
		color: maps ? 0xf4efe6 : 0x8a8884,
		roughness: 0.75,
		envMap: room,
		envMapIntensity: REFLECTED.paint,
		...(maps && {
			map: maps.colour,
			normalMap: maps.normal,
			normalScale: new Vector2(MOON.slope, MOON.slope),
			displacementMap: maps.height,
			displacementScale: range,
			displacementBias: -range * RELIEF.mean
		})
	});

	// The plinth, as the cup's: a pad of felt, the step, the block, and the plate on its front.
	const { w, h, step, out, felt: pad } = PLINTH;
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

	// The stand, and the moon in its cup. The moon is the way round it is seen from the earth,
	// as near as it was set down: its near side to the front, turned and tipped a little from true.
	g.add(mesh(new LatheGeometry(stand, 64), brass));
	const moon = mesh(new SphereGeometry(MOON.r, 192, 96), paint, 0, CENTRE, 0);
	moon.rotation.set(0.12, -Math.PI / 2 + 0.18, -0.06);
	g.add(moon);

	// The print, on its side: stood on its long edge and leaned back against the stand.
	const paper = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8 });
	const face = new MeshStandardMaterial({ map: landscape(), roughness: 0.4 });
	const propped = new Group();
	propped.position.set(PROPPED.aside, PLINTH.h, PROPPED.from);
	propped.rotation.set(-leaning(), PROPPED.yaw, 0, 'YXZ');
	const print = mesh(new BoxGeometry(PHOTO.w, PHOTO.h, PHOTO.thick), [paper, paper, paper, paper, face, paper], 0, PHOTO.w / 2, 0);
	print.rotation.z = Math.PI / 2;
	propped.add(print);
	g.add(propped);

	// The room's lights go down while something is held, and what the trophy reflects with them,
	// unless it is the trophy that is held. Its shade fades as it is lifted off the tray.
	let dimmed = 0;
	let up = 0;
	const lit = () => {
		const k = 1 - dimmed * (1 - up);
		brass.envMapIntensity = REFLECTED.brass * k;
		lacquered.envMapIntensity = REFLECTED.wood * k;
		paint.envMapIntensity = REFLECTED.paint * k;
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
