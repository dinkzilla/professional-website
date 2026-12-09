// The rack (grey-box prototype): a tall, narrow equipment rack on legs against a dark wall, with
// block-out objects (see items.ts). Some are mounted in it, their
// panels flush with its front; the others stand on its shelves, and some of those come forward
// when picked.
//
// Nothing scrolls: the canvas is fixed over the window and the unit is fitted into it. The camera looks at the wall square-on
// from its left at about eye level. One world unit is `ppu` pixels where the middle of the unit's
// front edge is drawn.
//
// Nothing is drawn unless something changed: resize, hover, an object in flight, or one
// that works by itself showing something new (the tv does, with every frame of video). What
// changes by itself is drawn at no more than AMBIENT_FPS, and the shadows of a light are drawn
// again only when something in that light has moved.
//
// Most objects are picked up to be looked at. Some have parts that work where they are (the video
// module's knob and switch): those are pressed in place, with nothing picked up.
//
// The scene outlives the page that shows it. It owns its canvas, so it can be built and drawn
// once before the personal page is ever visited (see ready.ts), then put on that page the moment
// it mounts, and taken off again, intact, when the visitor leaves.

import {
	ACESFilmicToneMapping,
	Box3,
	BoxGeometry,
	CanvasTexture,
	Color,
	CubeCamera,
	ExtrudeGeometry,
	Frustum,
	Group,
	HalfFloatType,
	HemisphereLight,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	Object3D,
	Path,
	PCFShadowMap,
	PerspectiveCamera,
	Quaternion,
	Raycaster,
	RepeatWrapping,
	Scene,
	Shape,
	SpotLight,
	SRGBColorSpace,
	type Texture,
	Vector2,
	Vector3,
	WebGLCubeRenderTarget,
	WebGLRenderer,
	type Intersection
} from 'three';
import { buildRoom, CORNER, SHADOWS } from './room.ts';
import { breath, deepBreath } from './pace.ts';
import { finished, made, step } from './progress.ts';
import { rackWiring } from './wiring.ts';
import { smooth } from './parts.ts';
import {
	BOARD,
	FLOOR,
	screw,
	items,
	LEGS,
	loadModels,
	loadPrinting,
	PINBOARD,
	RACK_DEPTH,
	RACK_WIDTH,
	STANDOFF,
	WALL_OFF,
	WALL,
	type Control,
	type Item,
	type Link,
	type Rattle,
	type Press,
	type Works
} from './items.ts';

// The unit, in world units (one is about half a metre). The wall is the plane z = 0, the unit
// stands a little off it (STANDOFF), and y = 0 is
// a little above the tallest thing on the top shelf, with the shelves going down from there.
const WIDTH = RACK_WIDTH; // inside, between the posts
const DEPTH = RACK_DEPTH;
const HEADROOM = 0.2; // clear space left above the tallest object on the unit's top
const POST = 0.06; // the posts are square, and stand a touch proud of the shelves
const FULL_WIDTH = WIDTH + 2 * BOARD;
const UNIT = 0.1; // one rack unit: the posts' mounting holes come three to every two
const CLEARANCE = UNIT; // clear space left above the tallest object on a tray inside the rack
const SHEET = 0.012; // the thickness of a tray bolted into the rack, which is folded sheet metal
// Where the three holes are in each two units of a post, as a share of the way down it.
const HOLES = [1 / 7, 1 / 2, 6 / 7];
const HOLE = 0.36 * POST; // they are square, and this wide
// The slots cut in a tray: their length between the centres of their round ends, the radius of
// those, and how far apart they are across the tray and along it.
const SLOT = { length: 0.11, r: 0.02, across: 0.15, along: 0.15 };
const BLACK = '#17171a'; // the rack's powder coat

const rad = (degrees: number) => (degrees * Math.PI) / 180;

// The view: from the unit's left, about level with its upper shelves, so that shelves above eye
// level slope one way on screen and those below it the other. The camera turns to face the unit
// but does not tilt: the little height it has over the window's centre comes from shifting the
// frustum (a "shift lens"), which keeps the posts vertical.
const FOV = rad(26); // vertical field of view across the window
const TURN = rad(-16); // how far round the unit is seen from; negative is from its left
const RISE = rad(3); // how far above the window's centre the camera looks from
// The unit's width as it appears: its front, turned, plus the end that shows.
const SEEN_WIDTH = FULL_WIDTH * Math.cos(TURN) + DEPTH * Math.abs(Math.sin(TURN));
const MARGIN = 44; // px kept clear above and below the unit
// The unit sits this many px above centre: there is clear air over the things on its top shelf,
// and its near bottom corner hangs low in perspective, so true centre looks too low.
const RAISE = 32;
const GUTTER = 28; // px kept clear either side
const PAGE_EDGE = 6; // px kept clear either side of a page held up to be read
const SHELVES = 4; // the unit has this many shelves, and is sized so they fit the window's height...
const MIN_PPU = 150; // ...unless that would make it narrower than this many px per unit
const OFF_CENTRE = 0.12; // in wide windows the unit sits this share of the width left of centre
const PANEL_MIN = 280; // px of wall needed right of the unit for the panel to go there
const PICK_S = 0.55; // seconds for an object to come forward or go back
// What wobbles under the pointer rocks from side to side, each rock smaller than the last, at
// this many rocks over and back in this many seconds. It does not rock until it is still: at the
// top of its second rock, which is to the other side from its first, it starts down and is
// stopped short, with this much of that rock's tilt left, and it is left like that.
const ROCK_S = 1.1;
const ROCKS = 3;
const ROCK_FADES = 2.2; // how fast the rocks get smaller
const ROCK_STOPS = 3 / (4 * ROCKS); // when its second rock is at its top, as a share of ROCK_S
const ROCK_KEPT = 0.65;
const REST_S = ROCK_S * (ROCK_STOPS + 1 / (2 * ROCKS)); // and when it has come to rest
/** How far over it is, as a share of how far it rocks, this far through ROCK_S. */
const rocking = (through: number) => {
	const swing = (at: number) => Math.exp(-ROCK_FADES * at) * Math.sin(2 * Math.PI * ROCKS * at);
	if (through <= ROCK_STOPS) return swing(through);
	return swing(ROCK_STOPS) * (1 - (1 - ROCK_KEPT) * smooth(ROCK_STOPS, ROCK_STOPS + 1 / (2 * ROCKS), through));
};
// What is loose where it is fixed turns under the pointer as far as it is free to, first one way
// and then the other, where it bounces once and is left, hard against what holds it, until the
// pointer leaves it. All of that takes this many seconds.
const RATTLE_S = 0.35;
/** How far it has turned, as a share of how far it can (the way it is left is 1), this far through RATTLE_S. */
const loosened = (through: number) => {
	// Away, faster as it goes, until it is stopped.
	if (through < 0.25) return -((through / 0.25) ** 2);
	// Back the other way, through where it began, until it is stopped again.
	if (through < 0.6) return -1 + 2 * ((through - 0.25) / 0.35) ** 2;
	// And a bounce off that stop, a third of the way back, before it lies against it.
	const after = (through - 0.6) / 0.4;
	return 1 - 0.35 * Math.sin(Math.PI * after) * (1 - after);
};
const DIM = 0.65; // how much of the room's lighting is lost while an object is held
// The light on what is held: how far above the middle of it, and how far to the camera's side of
// it. It lights that object and not the room behind it: its beam is only as wide as the object
// (see hold), and it gives out before it has gone much further than the object. Until then it
// falls off across the object much as a light does with distance, and it is this bright.
const HELD_LIGHT = { up: 2.4, near: 1.4, bright: 3.5 };
const HELD_AWAY = Math.hypot(HELD_LIGHT.up, HELD_LIGHT.near);
const HELD_REACH = HELD_AWAY * 1.66;
const HELD_EDGE = 0.12; // the angle its beam takes to fade out, outside the object
// The window is centred on the unit's front and its visible side together: this far along the wall.
const MIDDLE = (DEPTH * Math.sin(TURN)) / 2;
// A finger dragged sideways slides the view along the wall with it, once it has gone this many px
// (short of that it may be a tap). The camera does not move: the window is slid across the
// picture it takes, as it would be across a wider screen, so nothing in the room moves against
// anything else (but see outlook, in room.ts). Flicked, the view coasts on. Let go, it stays
// where it was slid to, and drifts back to where it was only once nothing has touched the window
// for IDLE_S seconds.
const PAN_SLOP = 8;
// How far it slides: until these come to the window's edge. On the left, a point on the back
// wall just past the board; on the right, one on the wall that comes toward the viewer, this far
// out from the corner (which is just past the rods that hang there). Nothing slides in a window that already takes them in.
const PAN_LEFT = { x: PINBOARD.left - 0.3, z: 0 };
const PAN_RIGHT = { x: CORNER, z: 1.6 };
// The drift back takes this many seconds, and this many more from as far as the view slides.
const IDLE_S = 3;
// A finger lifted while going slower than this many px a second was not a flick: it was putting
// the view where it wanted it, and the view stays there. Faster, the view coasts on, at first with
// only some of the finger's speed, and with all of it from twice this.
const COAST_MIN = 150;
const COAST_STALE_S = 0.04; // nor was a finger flicked that had been still this long when it lifted
// How fast a finger was going when it lifted is judged from where it was over this many seconds
// before, and not from its last step alone: a finger rolling off the glass makes a last little
// jump that is no part of the drag. The places it was count for less the longer ago they were,
// by 1/e every COAST_RECENT_S, so that a finger slowing down is not taken to be going as fast as
// it was. Nor do places count from before it last turned back, by more than COAST_TURN_PX.
const COAST_TRAIL_S = 0.1;
const COAST_RECENT_S = 0.02;
const COAST_TURN_PX = 2;
// A coasting view loses all but 1/e of its speed in this many seconds, as a page flicked on a
// phone does, near enough: a good flick takes it the length of the wall.
const COAST_S = 0.5;
// px a second: slower than this it has stopped. Any slower, and it would be creeping along by
// less than a px a frame, for as long again, to no purpose a visitor could see.
const COAST_STOP = 40;
// A finger on the window while the view coasts faster than this (px a second) is only there to
// stop it, and is not a tap on what is under it. Slower, the view looks still already.
const CATCH_MIN = 100;
// Flicked back toward where the view rests, from out beyond this share of the way from there to
// the end of the wall, it comes to rest just there: if it would have stopped by itself no further
// short of there than that share, or anywhere past it short of the other end of the wall.
const HOME_SHARE = 1 / 3;
const DRIFT_S = 1.5;
const DRIFT_FAR_S = 2;
// What goes on by itself (the air stirring things, the video, the name running across the
// cassette player's display) has the scene drawn this many times a second and no more, however
// many of them ask and however fast the screen is. Anything the visitor does, and anything in
// flight, is drawn with every frame the screen has.
const AMBIENT_FPS = 30;
// A frame is taken if it comes this many ms short of its time: screens do not keep time exactly,
// and one that waited for the frame after would run at half the speed meant.
const AMBIENT_EARLY_MS = 4;

export type LayoutMode = 'tall' | 'side';

export interface Layout {
	/**
	 * Tall: the unit is centred, and a picked object shows above its panel. Side: the unit sits
	 * left of centre, a picked object comes up in front of it, and the panel is on its right.
	 */
	mode: LayoutMode;
	/** Where the unit's right edge is on screen. */
	unitRight: number;
}

/** What the scene needs from the page it is shown on. */
export interface Host {
	/** The height to lay out for: the viewport with the browser's bars showing. */
	fitHeight: () => number;
	onLayout: (layout: Layout) => void;
	/**
	 * An object was tapped (its id), or the space around a held object was (null). The page has
	 * the object picked up, unless it is one that does something else (`link` in types.ts).
	 */
	onTap: (id: string | null) => void;
	/**
	 * The scene can no longer be drawn: the browser has taken its graphics context away (a phone
	 * does, when it is short of memory), and it does not come back short of loading the page again.
	 */
	onLost: () => void;
}

export type Shelf = Awaited<ReturnType<typeof createShelf>>;

/**
 * The room as lines, for the drawing of it that the page shows while it is built (see `outline`,
 * and src/routes/personal/+page.svelte): a box for each thing in it.
 */
export interface Outline {
	/** The window it was drawn for, in CSS px: where the lines are is in the same. */
	width: number;
	height: number;
	shapes: {
		/** What it is of: an object's id, or a part of the room or the rack. */
		id: string;
		/** What has to be built for it to be there (see `made` in progress.ts). */
		on: string;
		/** Its lines, as an SVG path. */
		d: string;
		/** Its top left corner, where its name goes. */
		x: number;
		y: number;
	}[];
}

interface Placed {
	item: Item;
	group: Group;
	box: Box3; // its bounding box, in its own coordinates
	centre: Vector3; // of its bounding box, in its own coordinates
	height: number; // how far its top is above the shelf it stands on
	sunk: number; // how far its origin is above the shelf, its lowest point resting on it
	size: number; // roughly its largest dimension
	shelfPosition: Vector3;
	shelfRotation: Quaternion;
	heldPosition: Vector3;
	heldRotation: Quaternion;
	t: number; // 0 on the shelf, 1 held
	nudge: number; // 0 to 1: leaning out under the cursor
	rock: number; // seconds since it was set wobbling, or -1: it is still
	tip: number; // 0 to 1: how much of its wobble, and of the tilt that leaves it with, is left
	works?: Works; // what it does by itself, if anything
}

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Build the scene and draw it once, off the page, so that it can be shown without delay. */
export async function prepare(): Promise<Shelf> {
	// Each piece of the work is reported as it begins (see progress.ts), for the page that shows it.
	step('loadPrinting(), loadModels()');
	await Promise.all([loadPrinting(), loadModels()]);
	const shelf = await createShelf();
	await shelf.warm();
	finished();
	return shelf;
}

/**
 * The face of a rack post, two units of it: black, with three square holes cut right through it,
 * spaced as they are on a real one (closer across the joins between tiles than within them).
 * The posts are drawn as boxes, but with the holes cut in both drilled faces and nothing drawn
 * of the insides, what is behind a post shows through them.
 */
function mountingHoles() {
	const W = 96;
	const H = Math.round((W * 2 * UNIT) / POST);
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.fillStyle = BLACK;
	c.fillRect(0, 0, W, H);
	const size = (W * HOLE) / POST;
	for (const at of HOLES) {
		const x = (W - size) / 2;
		const y = at * H - size / 2;
		c.clearRect(x, y, size, size);
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.wrapT = RepeatWrapping;
	texture.anisotropy = 8;
	return texture;
}

// Built a piece at a time, with a breath between pieces (see pace.ts), so that the page it is
// built in the background of is not held up for the whole of it.
async function createShelf() {
	await deepBreath();
	const canvas = document.createElement('canvas');
	// The page showing the scene, if one is.
	let host: Host | undefined;

	const renderer = new WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	// The kind the shaders are compiled for ahead of time (see warm) has to be the kind they are
	// drawn with, or every one of them is compiled a second time at the first draw.
	renderer.shadowMap.type = PCFShadowMap;
	renderer.toneMapping = ACESFilmicToneMapping;

	const scene = new Scene();
	scene.background = new Color(0x000000);
	const camera = new PerspectiveCamera();

	const steel = new MeshStandardMaterial({ color: BLACK, roughness: 0.55 });
	// The faces of the posts that things are bolted to, front and back, with their square holes.
	const holes = mountingHoles();
	const rail = new MeshStandardMaterial({ map: holes, roughness: 0.55, alphaTest: 0.5 });
	// The tray: red anodised sheet. Metal is only what it reflects, so it is given a picture of
	// the room as it is, taken from inside the rack (see reflect). Nothing is lit that is not
	// lit in the room.
	const surroundings = new WebGLCubeRenderTarget(128, { type: HalfFloatType });
	const probe = new CubeCamera(0.05, 60, surroundings);
	const red = new MeshStandardMaterial({
		color: 0xd81a22,
		roughness: 0.65,
		metalness: 0.1,
		envMap: surroundings.texture,
		// Only a quarter of the reflection: at full strength it washes out the shadows cast on it.
		envMapIntensity: 0.25
	});
	// What it reflects can hold a light too bright to be a number, and what is not a number is
	// drawn black, and, seen through glass, with a white edge: where that happens the tray is
	// drawn as it is in deep shade.
	red.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <opaque_fragment>',
			'#include <opaque_fragment>\n\tif ( any( isnan( gl_FragColor.rgb ) ) || any( isinf( gl_FragColor.rgb ) ) ) gl_FragColor.rgb = diffuseColor.rgb * 0.04;'
		);
	};
	const drilled = [steel, steel, steel, steel, rail, rail];
	scene.add(new HemisphereLight(0xcfd8ff, 0x1a1410, 0.22));

	// Lights the wall around the unit, brightest at the top and falling off to the sides.
	const wash = new SpotLight(0xffe7c8, 60, 0, 0.75, 1, 1.6);
	scene.add(wash, wash.target);
	if (SHADOWS) {
		wash.castShadow = true;
		wash.shadow.mapSize.set(4096, 4096);
		wash.shadow.camera.near = 1;
		wash.shadow.camera.far = 20;
		wash.shadow.bias = -0.0004;
		wash.shadow.normalBias = 0.01;
		// Soft: each edge is blurred over this many texels of the map, and the shadows are not
		// quite full strength.
		wash.shadow.radius = 6;
		wash.shadow.intensity = 0.75;
	}

	// Lights whichever object is being held, from above it, and nothing else (see HELD_LIGHT).
	const heldLight = new SpotLight(0xfff1dc, 0, HELD_REACH, 0.6, 0.9, 0);
	scene.add(heldLight, heldLight.target);

	// Lost for good (see Host.onLost): nothing more is drawn. Nor is a press taken: what is under
	// one can still be found without a context, and nobody can see what it would pick up. (The
	// handlers say no as well, since a finger already down goes on sending to the canvas.)
	let lost = false;
	canvas.addEventListener('webglcontextlost', () => {
		lost = true;
		canvas.style.pointerEvents = 'none';
		cancelAnimationFrame(frame);
		frame = 0;
		host?.onLost();
	});

	const unit = new Group();

	const placed: Placed[] = [];
	step('item.build()', items.length);
	for (const item of items) {
		await breath();
		const group = item.build();
		group.traverse((o) => (o.userData.item = item.id));
		const bounds = new Box3().setFromObject(group);
		// Measured again as it stands on the shelf: turned, and tipped over if it leans, which lifts
		// one edge of its base and drops the other.
		const shelfRotation = new Quaternion()
			.setFromAxisAngle(Y_AXIS, item.yaw ?? 0)
			.multiply(new Quaternion().setFromAxisAngle(Z_AXIS, item.lean ?? 0));
		group.quaternion.copy(shelfRotation);
		const standing = new Box3().setFromObject(group);
		scene.add(group);
		placed.push({
			item,
			group,
			box: bounds,
			centre: bounds.getCenter(new Vector3()),
			height: standing.max.y - standing.min.y + (item.up ?? 0),
			sunk: item.flush ? 0 : (item.up ?? 0) - standing.min.y,
			size: bounds.getSize(new Vector3()).length() * 0.8,
			shelfPosition: new Vector3(),
			shelfRotation,
			heldPosition: new Vector3(),
			heldRotation: new Quaternion(),
			t: 0,
			nudge: 0,
			rock: -1,
			tip: 0,
			works: group.userData.works
		});
		made(item.id);
	}
	const working = placed.flatMap((p) => p.works ?? []);
	// What is kept in or on another object, with the object that carries it.
	const riders = placed.flatMap((p) => {
		const on = placed.find((other) => other.item.id === p.item.rides);
		return on ? [{ p, on }] : [];
	});
	const carried = { by: new Quaternion(), at: new Vector3(), turned: new Quaternion() };
	// What turns on its pin under the pointer: where the pin is, how far round, and how far that moves it.
	const swung = { at: new Vector3(), by: new Quaternion(), moved: new Vector3() };
	const rocked = new Quaternion();

	// Each shelf is only as tall as its tallest object needs. `pitch` is the distance from the
	// surface above (the underside of the unit's top, for the first) to the shelf's own surface.
	// What is under each bay. The unit's top and bottom are thick boards. Between them, a bay of
	// mounted gear has nothing under it, since the gear hangs from the posts by its panel, and a
	// bay of loose things has a sheet-metal tray, bolted to the posts like anything else.
	const mounted = new Set<number>();
	for (const item of items) if (item.flush) mounted.add(item.shelf);
	const thickness = (index: number, count = SHELVES) =>
		index === 0 || index === count - 1 ? BOARD : mounted.has(index) ? 0 : SHEET;
	// What is over a bay is never the unit's bottom.
	const above = (index: number) => thickness(index - 1, Infinity);

	const pitch: number[] = [];
	for (const p of placed) {
		if (p.item.shelf === WALL || p.item.shelf === FLOOR) continue;
		// Something mounted in the rack fills its bay.
		// And something that is lifted over what stands in front of it has that much room over it,
		// and a little to spare.
		const clear = Math.max(p.item.shelf === 0 ? HEADROOM : CLEARANCE, (p.item.over ?? 0) + 0.012);
		const needed = (p.item.flush ?? p.height + clear) + above(p.item.shelf);
		pitch[p.item.shelf] = Math.max(pitch[p.item.shelf] ?? 0, needed);
	}
	const drop = (count: number) => pitch.slice(0, count).reduce((sum, h) => sum + h, 0);
	// From y = 0 down to the floor.
	const unitHeight = () => drop(SHELVES) + BOARD + LEGS;
	const shelfY = (index: number) => -drop(index + 1);

	// The walls, the floor the legs stand on, and what is outside (see room.ts).
	step('buildRoom()');
	await deepBreath();
	const room = await buildRoom(unitHeight());
	await deepBreath();
	scene.add(room.group);
	made('room');
	working.push(...room.works);

	// The lights that cast shadows. Drawing a light's shadows is drawing the whole room over again
	// from where the light is, so it is done only when `draw` says it is needed.
	const casting = SHADOWS ? [wash, room.sun] : [];
	for (const light of casting) light.shadow.autoUpdate = false;

	async function buildUnit() {
		const height = unitHeight();
		const add = (
			w: number,
			h: number,
			d: number,
			x: number,
			y: number,
			z: number,
			material: MeshStandardMaterial | MeshStandardMaterial[] = steel
		) => {
			const m = new Mesh(new BoxGeometry(w, h, d), material);
			m.position.set(x, y, z);
			m.castShadow = true;
			m.receiveShadow = true;
			unit.add(m);
		};
		// Open shelving: no back or sides, just a post at each corner. The posts stop at the top
		// shelf, which has nothing over it, and carry on below the bottom one as legs. The wall
		// shows through behind.
		const posts = height + shelfY(0);
		const postX = FULL_WIDTH / 2 - POST / 2 + 0.005;
		/** The height of the nth hole down a post. */
		const holeY = (n: number) => shelfY(0) - (Math.floor(n / 3) + HOLES[n % 3]) * 2 * UNIT;
		// The holes are counted down from the top of the posts.
		// They stop at the underside of the unit's bottom: the legs below it are plain.
		const drilledLength = posts - LEGS;
		holes.repeat.set(1, drilledLength / (2 * UNIT));
		holes.offset.y = Math.ceil(holes.repeat.y) - holes.repeat.y;
		for (const side of [-1, 1]) {
			for (const z of [POST / 2 - 0.005, DEPTH - POST / 2 + 0.005]) {
				add(POST, drilledLength, POST, side * postX, shelfY(0) - drilledLength / 2, z, drilled);
				add(POST, LEGS, POST, side * postX, shelfY(0) - drilledLength - LEGS / 2, z);
			}
		}
		for (let i = 0; i < SHELVES; i++) {
			const thick = thickness(i);
			if (thick === BOARD) add(FULL_WIDTH, BOARD, DEPTH, 0, shelfY(i) - BOARD / 2, DEPTH / 2);
			else if (thick) {
				// A tray, as a rack shelf is made: a sheet between the posts with a wall up each side,
				// tall at the front, where it ends in an ear lying on the post's face, and sloping
				// down to almost nothing at the back. The ear covers four of the post's holes and
				// is bolted through the top and bottom ones.
				const inside = 2 * postX - POST;
				const base = shelfY(i) - SHEET;
				// The sheet is drawn from above (width across, depth up from the front edge) with
				// rows of slanted, round-ended slots cut through it for air, then laid flat.
				const sheet = new Shape()
					.moveTo(-inside / 2, 0)
					.lineTo(inside / 2, 0)
					.lineTo(inside / 2, DEPTH)
					.lineTo(-inside / 2, DEPTH)
					.closePath();
				const EDGE = 0.1; // left solid round the slots
				const columns = Math.floor((inside - 2 * EDGE) / SLOT.across);
				const rows = Math.floor((DEPTH - 2 * EDGE) / SLOT.along);
				for (let column = 0; column <= columns; column++) {
					for (let row = 0; row <= rows; row++) {
						const x = (column - columns / 2) * SLOT.across;
						const y = DEPTH / 2 + (row - rows / 2) * SLOT.along;
						const dx = (SLOT.length / 2) * Math.SQRT1_2;
						const slot = new Path();
						slot.absarc(x + dx, y + dx, SLOT.r, -Math.PI / 4, (3 * Math.PI) / 4, false);
						slot.absarc(x - dx, y - dx, SLOT.r, (3 * Math.PI) / 4, (7 * Math.PI) / 4, false);
						slot.closePath();
						sheet.holes.push(slot);
					}
				}
				const plate = new Mesh(
					new ExtrudeGeometry(sheet, { depth: SHEET, bevelEnabled: false, curveSegments: 6 }),
					red
				);
				plate.rotation.x = -Math.PI / 2;
				plate.position.set(0, base, DEPTH);
				plate.castShadow = true;
				plate.receiveShadow = true;
				unit.add(plate);
				// A low lip along the back, to stop things being pushed off it. It runs between the
				// side walls, which come down to its height where they meet it.
				const LIP = 0.06; // above the underside of the tray
				add(inside - 2 * SHEET, LIP, SHEET, 0, base + LIP / 2, SHEET / 2, red);
				// The lowest hole clear of the tray, and the third above it.
				let low = 0;
				while (holeY(low + 1) >= base + 0.025) low++;
				const bolts = [holeY(low), holeY(low - 3)];
				const earTop = bolts[1] + 0.03;
				// The ear lies on the front of the post, and the wall comes forward past the post to
				// the ear's face, so that the two meet in a corner with no gap between them.
				const EAR = 0.008; // its thickness
				const front = DEPTH + 0.005 + EAR;
				const wall = new Shape()
					.moveTo(0, base)
					.lineTo(front, base)
					.lineTo(front, earTop)
					.lineTo(DEPTH - 0.04, earTop)
					.lineTo(0, base + LIP)
					.closePath();
				for (const side of [-1, 1]) {
					// Drawn in the plane of the rack's side (depth across, height up), then turned into it.
					const m = new Mesh(new ExtrudeGeometry(wall, { depth: SHEET, bevelEnabled: false }), red);
					m.rotation.y = -Math.PI / 2;
					m.position.x = side * (inside / 2 - SHEET / 2) + SHEET / 2;
					m.castShadow = true;
					m.receiveShadow = true;
					unit.add(m);
					const earWidth = POST + 0.006; // from the wall's outer face to just past the post
					const earX = side * (inside / 2 + earWidth / 2);
					add(earWidth, earTop - base, EAR, earX, (earTop + base) / 2, front - EAR / 2, red);
					for (const y of bolts) {
						const head = screw();
						head.position.set(side * postX, y, front);
						unit.add(head);
					}
				}
			}
		}
		unit.position.z = STANDOFF;
		scene.add(unit);

		room.group.position.y = -height;

		wash.position.set(0, 2.2, 4.5);
		wash.target.position.set(0, -height * 0.35, 0);

		for (const p of placed) {
			if (p.item.shelf === WALL) {
				// Just off the wall: against the board, or hanging from a hook.
				p.shelfPosition.set(p.item.x, (p.item.up ?? 0) + (p.item.pinned ? room.lift : 0) - height, WALL_OFF + (p.item.proud ?? 0));
				continue;
			}
			p.shelfPosition.set(
				p.item.x,
				(p.item.shelf === FLOOR ? -height : shelfY(p.item.shelf)) + p.sunk,
				// A mounted panel lies against the fronts of the posts.
				STANDOFF + (p.item.flush ? DEPTH + 0.008 : DEPTH * (1 - (p.item.back ?? 0.5)))
			);
		}

		// The wiring that runs up the rack: the tv's lead, from the power strip on the floor, and
		// the ribbon from the cassette player to the video module (see wiring.ts). It is part of the
		// unit, but placed from the wall, which the unit stands off.
		const tv = placed.find((p) => p.item.id === 'tv')!;
		const wiring = await rackWiring({
			floor: -height,
			top: shelfY(0),
			video: shelfY(1),
			cassette: shelfY(3),
			tv: { position: tv.shelfPosition, rotation: tv.shelfRotation },
			plug: room.tvPlug
		});
		wiring.position.z = -STANDOFF;
		unit.add(wiring);
	}

	/**
	 * Do something with the room as the tray reflects it: without the rack, or anything in it. They
	 * are taken out of the scene, not just hidden, so that nothing is compiled for them either.
	 */
	function emptied(work: () => void) {
		const rack = [unit, ...placed.filter((p) => p.item.shelf >= 0).map((p) => p.group)];
		scene.remove(...rack);
		work();
		scene.add(...rack);
	}

	/** Take the picture of the room that the tray reflects: from the middle of the rack. */
	function reflect() {
		emptied(() => {
			probe.position.set(0, -unitHeight() / 2, STANDOFF + DEPTH / 2);
			probe.update(renderer, scene);
		});
	}

	// --- Layout: window size to camera ---------------------------------------------------------

	let width = 0; // of the canvas, in CSS px
	let height = 0;
	let fit = 0; // the height the unit is fitted to (see Host.fitHeight)
	let ppu = 1; // px per world unit at the shelves' front edge
	let focal = 1; // px: the camera's distance from that plane, in screen pixels
	let shift = 0; // px: how far below the camera's axis the window's centre is
	let aside = 0; // px: how far to the right of the camera's axis it is
	let offset = 0; // px: how far right of the window's centre the unit is (negative: left)
	let top = 0; // px from the top of the window to the top of the unit
	let mode: LayoutMode = 'tall';
	let held: Placed | undefined;
	let pan = 0; // px: how far the view has been slid to the right of where it rests
	let panMin = 0; // as far as it slides either way
	let panMax = 0;
	const view = new Frustum(); // what the window takes in, from where the camera is
	const through = new Matrix4();

	function layout() {
		// Off the page, lay out for the window as a whole, which is what the canvas will cover.
		width = host ? canvas.clientWidth : window.innerWidth;
		height = host ? canvas.clientHeight : window.innerHeight;
		fit = Math.min(host?.fitHeight() ?? height, height);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		renderer.setSize(width, height, false);

		const widthFit = (width - 2 * GUTTER) / SEEN_WIDTH;
		const heightFit = (fit - 2 * MARGIN) / unitHeight();
		ppu = Math.min(widthFit, Math.max(heightFit, MIN_PPU));

		const unitPx = SEEN_WIDTH * ppu;
		const contentPx = unitHeight() * ppu + 2 * MARGIN;
		top = (contentPx <= fit ? (fit - unitHeight() * ppu) / 2 : MARGIN) - RAISE;

		// In a wide window the unit moves left of centre, leaving the wall on its right for the
		// panel. If that would not leave enough, it stays centred and the panel goes underneath.
		const spare = (width - unitPx) / 2;
		const move = Math.max(0, Math.min(width * OFF_CENTRE, spare - GUTTER));
		mode = width >= fit && spare + move >= PANEL_MIN ? 'side' : 'tall';
		offset = mode === 'side' ? -move : 0;

		focal = height / 2 / Math.tan(FOV / 2);
		shift = focal * Math.tan(RISE);
		camera.fov = (2 * Math.atan((height / 2 + shift) / focal) * 180) / Math.PI;
		camera.near = 0.1;
		camera.far = 200;
		aside = -offset;

		host?.onLayout({
			mode,
			unitRight: spare + unitPx + offset
		});
		panMax = Math.max(0, reach(PAN_LEFT, 0));
		panMin = Math.min(0, reach(PAN_RIGHT, width));
		pan = Math.min(panMax, Math.max(panMin, pan));
		// Whatever is held is moved to where it is held in a window of this size.
		recast = true;
		follow();
		// Resizing the canvas empties it. While nothing else is being drawn (see `still`), it is
		// drawn here and now, or it would stand black: a phone resizes the window as the page
		// arrives.
		if (stilled && host) drawNow();
	}

	// The scene is laid out again whenever the canvas changes size, as it is measured once it has.
	// The window's resize event is not waited on: a phone being turned round can send it before the
	// page has its new size, and nothing after, which left the scene laid out for the old size and
	// drawn stretched (on an iPhone, turned back upright).
	const resizing = new ResizeObserver(() => {
		if (canvas.clientWidth === width && canvas.clientHeight === height) return;
		layout();
		// This comes after the frame has been drawn, and resizing the canvas has emptied it: it is
		// drawn again before the screen shows it, or it would flash empty. (Laid out while nothing
		// else is drawn, it already has been.)
		if (!stilled) drawNow();
	});

	/**
	 * How far the view has to slide to bring a point of the room (at any height: the camera is not
	 * tilted) to `to` px across the window. The view slides as a window does across a picture, so
	 * everything in it moves by as much as it slides.
	 */
	function reach(point: { x: number; z: number }, to: number) {
		const distance = focal / ppu;
		// The point in the camera's own frame, with the view at rest.
		const c = new Vector3(point.x - MIDDLE, 0, point.z - DEPTH - STANDOFF).applyAxisAngle(Y_AXIS, -TURN);
		const depth = Math.max(distance - c.z, 0.1);
		const at = width / 2 - aside + (focal * (c.x + (aside + offset) / ppu)) / depth;
		return to - at;
	}

	/** Put the camera where the layout says, and anything held in front of it. */
	function follow() {
		aim();
		// The room's shadows stay where they are; the shadow of something held goes with it.
		request(!!held);
	}

	function aim() {
		const distance = focal / ppu;
		const centre = (top - height / 2) / ppu; // world y at the window's centre
		// The camera is placed so that this point lands in the middle of the window.
		camera.rotation.set(0, TURN, 0);
		camera.position
			.set((aside + offset) / ppu, -shift / ppu, -distance)
			.applyQuaternion(camera.quaternion)
			.negate()
			.add(new Vector3(MIDDLE, centre, DEPTH + STANDOFF));
		// The window is an off-centre part of a larger frustum, which puts the camera's axis above
		// or beside the window's centre without turning it. This also sets the aspect ratio.
		// Moving the unit off-centre is done the same way, so it looks the same wherever it sits.
		// So is sliding the view: the window moves across the frustum, and the camera stays put.
		camera.setViewOffset(
			width + 2 * Math.abs(aside),
			height + 2 * shift,
			Math.abs(aside) + aside - pan,
			2 * shift,
			width,
			height
		);
		camera.updateMatrixWorld();
		room.outlook(camera.position, pan / ppu);
		view.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		for (const p of placed) hold(p);
	}

	/**
	 * Where on screen (CSS px) a picked object is shown: in the middle of the window, wherever in
	 * it the unit is, and with this much room.
	 */
	function stage() {
		if (mode === 'tall') return { x: width / 2, y: fit / 2, w: width, h: fit * 0.5 };
		return { x: width / 2, y: fit / 2, w: SEEN_WIDTH * ppu, h: fit };
	}

	/**
	 * Where something to read is shown, having come out of a picked object: in the middle of the
	 * window too, in front of the object, with the whole of the window to fill: all of its width
	 * but a sliver, which is what a page is short of on a phone, and its height less a margin.
	 */
	function reading() {
		return { x: width / 2, y: fit / 2, w: width - 2 * PAGE_EDGE, h: fit * 0.88 };
	}

	/** Work out an object's held position and attitude: centred on the stage, facing the camera. */
	function hold(p: Placed) {
		// A flier's size as a page is known only once it is built, so it is kept on its group.
		const page: { w: number; h: number } | undefined = p.item.page ?? p.group.userData.page;
		const s = page ? reading() : stage();
		const distance = focal / ppu;
		const room = Math.min(s.w, s.h) * 0.72;
		const dz = page
			? // As near as fills its part of the window.
				Math.max(0.3, focal * Math.max(page.w / s.w, page.h / s.h))
			: Math.min(Math.max((p.size * focal) / (room * (p.item.near ?? 1)), 1.2), distance * 0.8);
		const down = s.y - height / 2 + shift; // px below the camera's axis
		const right = s.x - width / 2 + aside - pan; // px to the right of the camera's axis
		// Placed in the camera's own frame, since the camera may be turned relative to the wall.
		const target = new Vector3((right / focal) * dz, -(down / focal) * dz, -dz)
			.applyQuaternion(camera.quaternion)
			.add(camera.position);
		// Turn and tip it to face the camera, which looks at it off its axis, then apply its own
		// attitude.
		const tip = -Math.atan(down / focal) + (p.item.held?.pitch ?? 0);
		p.heldRotation
			.copy(camera.quaternion)
			.multiply(new Quaternion().setFromAxisAngle(Y_AXIS, -Math.atan(right / focal)))
			.multiply(new Quaternion().setFromAxisAngle(X_AXIS, tip))
			.multiply(new Quaternion().setFromAxisAngle(Y_AXIS, p.item.held?.yaw ?? 0));
		// The group's origin is its base, so offset it to put its middle on the target.
		p.heldPosition.copy(target).sub(p.centre.clone().applyQuaternion(p.heldRotation));
		if (p === held) {
			heldLight.position
				.set(0, 0, HELD_LIGHT.near)
				.applyQuaternion(camera.quaternion)
				.add(target)
				.setY(target.y + HELD_LIGHT.up);
			heldLight.target.position.copy(target);
			// Its beam is full across the whole of the object, whichever way that is turned (its size
			// is 0.8 of the longest line through it), and is gone a little way outside it.
			const across = Math.atan(p.size / 1.6 / HELD_AWAY) * 1.15;
			heldLight.angle = across + HELD_EDGE;
			heldLight.penumbra = HELD_EDGE / heldLight.angle;
		}
	}

	// --- Drawing ------------------------------------------------------------------------------

	let frame = 0;
	let last = 0;
	let hovered: Placed | undefined;
	// The part of what is held that the pointer is on a link of, where that part is loose (its
	// userData.rattle): how long it has been turning, how much of its turn is left, and whether
	// the pointer is still on it.
	let rattled: { part: Object3D; rock: number; tip: number; on: boolean } | undefined;

	/** The pointer has come onto a link on this part, or (with none) has left the one it was on. */
	function rattle(part: Object3D | undefined) {
		if (part === (rattled?.on ? rattled.part : undefined)) return;
		if (rattled) {
			rattled.on = false;
			if (part && part !== rattled.part) {
				rattled.part.rotation.z = 0;
				rattled.part.position.setX(0).setY(0);
			}
		}
		if (part) rattled = { part, rock: 0, tip: 1, on: true };
		request();
	}

	// Nothing is drawn while this is set (see `still`).
	let stilled = false;
	// The frame that is asked for can wait its turn (see AMBIENT_FPS): nothing has asked for it
	// but what goes on by itself.
	let ambient = false;
	let drawn = 0; // when the scene was last drawn, by the frames' clock
	// Something that casts a shadow has moved, or may have: every light's shadows are drawn again
	// with the next frame.
	let recast = true;

	/**
	 * Draw again, with the next frame the screen has. Unless told that nothing which casts a
	 * shadow has moved (the view has only slid), the shadows are drawn again with it.
	 */
	function request(cast = true) {
		if (cast) recast = true;
		ambient = false;
		if (host && !frame && !stilled && !lost) frame = requestAnimationFrame(draw);
	}

	/**
	 * Draw again because an object that works by itself has changed. Told which part of it shows
	 * the change, only if some of that part is in the window: a frame of video is not worth
	 * drawing for a tv that has been scrolled out of sight. Says whether it will be drawn.
	 */
	function redraw(showing?: Object3D) {
		if (showing && !view.intersectsObject(showing)) return false;
		// Nor will it be while nothing is (see `still`), or ever again.
		if (stilled || lost) return false;
		if (host && !frame) {
			ambient = true;
			frame = requestAnimationFrame(draw);
		}
		return true;
	}

	// Dev server only, with ?stats in the address: what each frame cost, in a corner of the window.
	const stats = import.meta.env.DEV && new URLSearchParams(location.search).has('stats') ? meter() : undefined;

	function meter() {
		const readout = document.createElement('pre');
		readout.style.cssText =
			'position:fixed;z-index:9;right:0;bottom:0;margin:0;padding:4px 6px;font:11px/1.3 monospace;color:#9f9;background:rgb(0 0 0 / 0.7);pointer-events:none;';
		let frames = 0;
		let shadows = 0;
		let spent = 0;
		let since = performance.now();
		return {
			readout,
			/** A frame was drawn: with this many lights' shadows, in this many ms of script. */
			frame(recastLights: number, ms: number) {
				frames++;
				shadows += recastLights;
				spent += ms;
				const now = performance.now();
				if (now - since < 1000) return;
				const { calls, triangles } = renderer.info.render;
				const { geometries, textures } = renderer.info.memory;
				readout.textContent =
					`${((frames * 1000) / (now - since)).toFixed(0)} fps  ${(spent / frames).toFixed(1)} ms script\n` +
					`${(shadows / frames).toFixed(1)} shadow passes a frame\n` +
					`${calls} calls  ${(triangles / 1000).toFixed(0)}k tris (last frame)\n` +
					`${geometries} geometries  ${textures} textures  dpr ${renderer.getPixelRatio()}`;
				frames = shadows = spent = 0;
				since = now;
			}
		};
	}

	/** Draw here and now, whatever was waiting to be drawn and for whatever reason. */
	function drawNow() {
		cancelAnimationFrame(frame);
		frame = 0;
		ambient = false;
		if (!lost) draw(performance.now());
	}

	function draw(now: number) {
		// What goes on by itself waits for its time. Its clocks are its own, so nothing is lost.
		if (ambient && now - drawn < 1000 / AMBIENT_FPS - AMBIENT_EARLY_MS) {
			frame = requestAnimationFrame(draw);
			return;
		}
		ambient = false;
		drawn = now;
		const began = stats ? performance.now() : 0;
		frame = 0;
		// Real elapsed time, so that a slow device drops frames instead of slowing the motion down.
		// (Never less than none: a frame may be timed from before the touch that asked for it.)
		const dt = Math.max(0, Math.min((now - (last || now)) / 1000, 0.25));
		last = now;
		let moving = false;
		let sliding = false; // the view is, which moves no shadow
		let lift = 0;

		if (coast) {
			// Losing speed all the while: as far as it goes in this time at the speed it has then.
			// It is not let past the end of the wall, nor past where it was sent to come to rest,
			// which it is slowed to reach just as it stops (see letGo). (The end of the wall may
			// have moved since, with the window.)
			const slowed = Math.exp(-dt / coast.takes);
			const on = pan + coast.v * coast.takes * (1 - slowed);
			let to = Math.min(panMax, Math.max(panMin, on));
			coast.v *= slowed;
			if (coast.end !== undefined && ((to - coast.end) * coast.v > 0 || Math.abs(coast.v) < COAST_STOP)) {
				to = Math.min(panMax, Math.max(panMin, coast.end));
			}
			if (to !== on || Math.abs(coast.v) < COAST_STOP) {
				coast = undefined;
				rest();
			}
			pan = to;
			aim();
			sliding = true;
		}
		if (drift) {
			// Slow away, and slow to rest.
			drift.t = Math.min(1, drift.t + dt / drift.takes);
			pan = drift.from * (1 - drift.t * drift.t * (3 - 2 * drift.t));
			if (drift.t === 1) drift = undefined;
			aim();
			sliding = true;
		}

		for (const p of placed) {
			let goal = p === held ? 1 : 0;
			// What rides on another object comes out of it once that is nearly all the way up. And
			// that is not put back until what came out of it is nearly all the way back in.
			const on = riders.find((rider) => rider.p === p)?.on;
			// If that has to be opened first, it waits for that as well.
			if (on) goal = on === held && on.t > 0.85 && (on.works?.opened?.() ?? true) ? 1 : 0;
			else if (!goal && riders.some((rider) => rider.on === p && rider.p.t > 0.15)) goal = p.t;
			if (p.t !== goal) {
				const step = dt / (p.item.takes ?? PICK_S);
				p.t = goal > p.t ? Math.min(goal, p.t + step) : Math.max(goal, p.t - step);
				moving = true;
			}
			const lean = p === hovered && !held ? 1 : 0;
			if (p.nudge !== lean) {
				// The pointer has just come onto something that wobbles: it is set going.
				if (lean && !p.nudge && p.item.wobble) {
					p.rock = 0;
					p.tip = 1;
				}
				const step = dt / 0.15;
				p.nudge = lean > p.nudge ? Math.min(lean, p.nudge + step) : Math.max(lean, p.nudge - step);
				moving = true;
			}
			const e = ease(p.t);
			// What has things standing in front of it goes straight up first, as far as clears them.
			// Then it comes forward at that height, which is one its bay has room for, and it is
			// out of the rack before it starts toward the height it is held at.
			const along = p.item.over ? smooth(0.2, 1, e) : e;
			p.group.position.lerpVectors(p.shelfPosition, p.heldPosition, along);
			p.group.quaternion.slerpQuaternions(p.shelfRotation, p.heldRotation, along);
			if (p.item.over) {
				p.group.position.y =
					p.shelfPosition.y +
					(p.heldPosition.y - p.shelfPosition.y) * smooth(0.4, 1, e) +
					p.item.over * smooth(0, 0.2, e) * (1 - smooth(0.4, 0.8, e));
			}
			if (p.item.wobble) {
				// It rocks for as long as `rest` says, and is left as that leaves it while the pointer
				// is on it. When the pointer goes, it is quick to stand up again.
				if (p.rock >= 0) {
					if (p.rock < REST_S) {
						p.rock = Math.min(REST_S, p.rock + dt);
						moving = true;
					}
					if (p.tip !== lean) {
						p.tip = lean ? Math.min(1, p.tip + dt / 0.25) : Math.max(0, p.tip - dt / 0.25);
						moving = true;
					}
					// Turned about the middle of its base and lifted by as much as the edge it is on
					// would lift it.
					const by = p.item.wobble * rocking(p.rock / ROCK_S) * smooth(0, 1, p.tip) * (1 - e);
					p.group.quaternion.multiply(rocked.setFromAxisAngle(Z_AXIS, by));
					p.group.position.y += (p.group.userData.foot ?? 0) * Math.abs(Math.sin(by));
					if (!lean && !p.tip) p.rock = -1;
				}
			} else if (p.item.swing) {
				// Turned in its own plane about its pin, which stays where it is.
				const pin = swung.at.set(0, p.group.userData.pin ?? 0, 0);
				swung.by.setFromAxisAngle(Z_AXIS, p.item.swing * p.nudge * (1 - e));
				swung.moved.copy(pin).applyQuaternion(swung.by).sub(pin).applyQuaternion(p.group.quaternion);
				p.group.position.sub(swung.moved);
				p.group.quaternion.multiply(swung.by);
			} else p.group.position.z += (p.item.out ?? 0.06) * p.nudge * (1 - e);
			lift = Math.max(lift, e);
			p.works?.lifted?.(e);
		}
		// What rides on another object is kept wherever that object now is, not at its own place on
		// the shelf: it goes where its carrier has been moved and turned to since it stood there.
		for (const { p, on } of riders) {
			carried.by.copy(on.shelfRotation).invert().premultiply(on.group.quaternion);
			carried.at.copy(p.shelfPosition).sub(on.shelfPosition).applyQuaternion(carried.by).add(on.group.position);
			carried.turned.copy(carried.by).multiply(p.shelfRotation);
			const e = ease(p.t);
			p.group.position.lerpVectors(carried.at, p.heldPosition, e);
			p.group.position.z += (p.item.out ?? 0.06) * p.nudge * (1 - e);
			p.group.quaternion.slerpQuaternions(carried.turned, p.heldRotation, e);
		}
		for (const works of working) if (works.tick(dt)) moving = true;
		// What is held may have finished something that ends with it being put back.
		if (held?.works?.done?.()) host?.onTap(null);
		// And with nothing held, something may want another object picked up.
		if (!held) {
			for (const works of working) {
				const id = works.picks?.();
				if (id) host?.onTap(id);
			}
		}
		if (rattled) {
			if (rattled.rock < RATTLE_S) {
				rattled.rock = Math.min(RATTLE_S, rattled.rock + dt);
				moving = true;
			}
			const goal = rattled.on ? 1 : 0;
			if (rattled.tip !== goal) {
				rattled.tip = goal ? Math.min(1, rattled.tip + dt / 0.25) : Math.max(0, rattled.tip - dt / 0.25);
				moving = true;
			}
			// Turned about the point it hangs from, which stays where it is.
			const { by, about }: Rattle = rattled.part.userData.rattle;
			const turned = -by * loosened(rattled.rock / RATTLE_S) * smooth(0, 1, rattled.tip);
			rattled.part.rotation.z = turned;
			rattled.part.position.setX(about * (1 - Math.cos(turned))).setY(-about * Math.sin(turned));
			if (!rattled.on && !rattled.tip) rattled = undefined;
		}

		wash.intensity = 8 * (1 - DIM * lift);
		heldLight.intensity = HELD_LIGHT.bright * lift;
		room.dim(DIM * lift);
		for (const works of working) works.dim(DIM * lift);

		// A light's shadows are drawn again if anything may have moved, and otherwise only if the air
		// is moving something that it shines on. (Where it shines is known once its shadows have been
		// drawn, which they are the first time whatever is asked.) Sliding the view does move what is
		// off its shelf, which is held where the window is: its shadow goes with it.
		let recasts = 0;
		for (const light of casting) {
			const lit = light.shadow.getFrustum();
			light.shadow.needsUpdate =
				recast ||
				moving ||
				(sliding && lift > 0) ||
				working.some((works) => {
					const stirred = works.stirs?.();
					return !!stirred && lit.intersectsObject(stirred);
				});
			if (light.shadow.needsUpdate) recasts++;
		}
		recast = false;

		renderer.render(scene, camera);
		stats?.frame(recasts, performance.now() - began);

		if (moving) request();
		else if (sliding) request(false);
		else last = 0;
	}

	// --- Input --------------------------------------------------------------------------------

	const raycaster = new Raycaster();
	const pointer = new Vector2();
	// The press now on the window. One that caught the view as it coasted only stops it.
	let down: { x: number; y: number; id: number; caught?: boolean } | undefined;
	// A finger sliding the view: where it was, and the view was, when it began to (or when it last
	// came back off the end of the wall).
	let panning: { id: number; x: number; from: number } | undefined;
	// Where the finger on the window has been lately, from when it came down (ms by the events'
	// clock, px): how fast it was going when it lifted is judged from this (see flung).
	let trail: { t: number; x: number }[] = [];
	// The view carrying on by itself after a flick, in px a second, losing all but 1/e of that
	// every `takes` seconds, and where it was sent to come to rest, if it was (see letGo).
	let coast: { v: number; takes: number; end?: number } | undefined;
	// The view on its way back to rest, from where it was let go, and how far through that it is.
	let drift: { from: number; t: number; takes: number } | undefined;

	/** The first thing at this place in the window, whatever it is. */
	function thingAt(x: number, y: number): Intersection | undefined {
		const rect = canvas.getBoundingClientRect();
		pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
		raycaster.setFromCamera(pointer, camera);
		// The rack and the board are not objects, but they hide what is behind them.
		const targets: Object3D[] = placed.filter((p) => p.group.visible).map((p) => p.group);
		return raycaster.intersectObjects([...targets, unit, room.board], true)[0];
	}

	/** The first thing under the pointer, whatever it is. */
	function under(event: { clientX: number; clientY: number }): Intersection | undefined {
		return thingAt(event.clientX, event.clientY);
	}

	/** The object that a press on this would pick up. */
	function itemAt(hit: Intersection | undefined): Placed | undefined {
		if (!hit) return;
		// A press on the board itself is for the flier nearest to it.
		if (hit.object === room.board) {
			const from = (p: Placed) => Math.hypot(p.shelfPosition.x - hit.point.x, p.shelfPosition.y - hit.point.y);
			const fliers = placed.filter((p) => p.item.id.startsWith('flier-') && p !== held);
			return fliers.sort((a, b) => from(a) - from(b))[0];
		}
		// A press on something that rides on another object is a press on that.
		const id = hit.object.userData.item;
		const on = riders.find((rider) => rider.p.item.id === id)?.on ?? placed.find((p) => p.item.id === id);
		// Something that stays on the shelf is not a hit, but it does hide what is behind it.
		return on && !on.item.fixed ? on : undefined;
	}

	/** The working part that a press on this would work. Nothing works while something is held. */
	function controlAt(hit: Intersection | undefined): Control | undefined {
		return held ? undefined : hit?.object.userData.control;
	}

	/** The link printed on what is held that a press on this would follow. */
	function linkAt(hit: Intersection | undefined): Link | undefined {
		const at = hit?.uv;
		const links: Link[] | undefined = hit?.object.userData.links;
		if (!held || !at) return;
		return links?.find((link) => at.x >= link.u[0] && at.x <= link.u[1] && at.y >= link.v[0] && at.y <= link.v[1]);
	}

	/** What a press on this would do to what is held, short of putting it back. */
	function pressAt(hit: Intersection | undefined): Press | undefined {
		return held ? hit?.object.userData.press : undefined;
	}

	/** The object or working part that a press on this would have, if that is one marked as small. */
	function smallAt(hit: Intersection | undefined): Placed | Control | undefined {
		const control = controlAt(hit);
		if (control) return control.small ? control : undefined;
		const item = itemAt(hit);
		return item?.item.small ? item : undefined;
	}

	// A finger is not as fine as a pointer. One that comes down beside something small is looked
	// for round where it did, this many px out and then further, at this many places each time.
	const NEAR_PX = [6, 12, 18];
	const ROUND = 8;

	/**
	 * What a finger that came down here is on. That is what is under it, unless something small is
	 * nearby and it is not on a working part: then it is on the small thing, and of two of those
	 * as near as each other, on the one that more of the places round it are on.
	 */
	function fingered(event: { clientX: number; clientY: number }): Intersection | undefined {
		const hit = under(event);
		if (held || controlAt(hit) || smallAt(hit)) return hit;
		for (const out of NEAR_PX) {
			const found = new Map<Placed | Control, { hit: Intersection; places: number }>();
			for (let i = 0; i < ROUND; i++) {
				const angle = (i / ROUND) * 2 * Math.PI;
				const near = thingAt(event.clientX + out * Math.cos(angle), event.clientY + out * Math.sin(angle));
				const small = smallAt(near);
				if (!small || !near) continue;
				const seen = found.get(small);
				if (seen) seen.places++;
				else found.set(small, { hit: near, places: 1 });
			}
			const most = [...found.values()].sort((a, b) => b.places - a.places)[0];
			if (most) return most.hit;
		}
		return hit;
	}

	// A press that starts on a part that turns, and how far down the window it had got at the
	// last click. From there it takes another CLICK_PX either way for the next one, so a finger
	// resting where one click came does not rock between two.
	const CLICK_PX = 12;
	let turning: { control: Control; id: number; y: number; turned: boolean } | undefined;

	/**
	 * How fast the finger sliding the view was going when it lifted, at `at` (ms by the events'
	 * clock), in px a second: the slope of the straight line that comes nearest to the places it
	 * was lately (see COAST_TRAIL_S). One that had been still a moment before was not flicked.
	 */
	function flung(at: number) {
		let lately = trail.filter((was) => was.t >= at - COAST_TRAIL_S * 1000);
		const latest = lately[lately.length - 1];
		if (!latest || at - latest.t > COAST_STALE_S * 1000) return 0;
		// The way it was going at the last: from the last place it was that is not where it lifted.
		// (However far apart in time those are: a phone that is slow to draw is slow to tell.)
		let before = lately.length - 2;
		while (before >= 0 && Math.abs(lately[before].x - latest.x) <= 0.5) before--;
		if (before < 0) return 0;
		const way = Math.sign(latest.x - lately[before].x);
		// And where it last turned back from going the other way.
		let back = latest.x; // as far back the other way as it has been since
		let from = lately.length - 1;
		for (; from > 0; from--) {
			const x = lately[from - 1].x;
			if (way * (x - back) > COAST_TURN_PX) break;
			back = way > 0 ? Math.min(back, x) : Math.max(back, x);
		}
		lately = lately.slice(from);
		if (latest.t - lately[0].t < 10) return 0;
		const weights = lately.map((was) => Math.exp((was.t - at) / (COAST_RECENT_S * 1000)));
		const all = weights.reduce((sum, w) => sum + w, 0);
		const t = lately.reduce((sum, was, i) => sum + weights[i] * was.t, 0) / all;
		const x = lately.reduce((sum, was, i) => sum + weights[i] * was.x, 0) / all;
		let across = 0;
		let over = 0;
		lately.forEach((was, i) => {
			across += weights[i] * (was.t - t) * (was.x - x);
			over += weights[i] * (was.t - t) ** 2;
		});
		return over ? (across / over) * 1000 : 0;
	}

	function letGo(at = performance.now()) {
		for (const press of [turning, panning]) {
			if (press && canvas.hasPointerCapture(press.id)) canvas.releasePointerCapture(press.id);
		}
		const flicked = panning ? flung(at) : 0;
		turning = panning = undefined;
		const fast = Math.abs(flicked);
		// Only just a flick, it coasts only a little: there is no step between staying put and coasting.
		const v = fast > COAST_MIN ? flicked * Math.min(1, (fast - COAST_MIN) / COAST_MIN) : 0;
		if (Math.abs(v) > COAST_STOP) {
			clearTimeout(idle);
			// Where it would come to rest by itself.
			const free = pan + Math.sign(v) * (Math.abs(v) - COAST_STOP) * COAST_S;
			const wall = v > 0 ? panMax : panMin;
			const home = (x: number) => x >= HOME_SHARE * panMin && x <= HOME_SHARE * panMax;
			// Flicked back toward where the view rests, it comes to rest there unless it would have
			// stopped well short of it, or gone the length of the wall (see HOME_SHARE). Flicked
			// further than the wall goes, it comes to rest at the end of it. Either way it slows all
			// the way there, as it would have slowed to a stop anywhere else: it is not stopped dead.
			// (Only if it is going fast enough to get there inside twice its usual slowing, though: a
			// slow one that would have stopped just inside HOME_SHARE is left to stop there, and to
			// drift home later, and not stretched into a crawl the whole way.)
			const beyond = (free - wall) * v > 0;
			const homing = Math.abs(pan) / (Math.abs(v) - COAST_STOP);
			const back =
				!home(pan) && pan * v < 0 && (home(free) || (free * v > 0 && !beyond)) && homing <= 2 * COAST_S;
			const end = back ? 0 : beyond ? wall : undefined;
			const takes = back ? homing : beyond ? Math.abs(wall - pan) / (Math.abs(v) - COAST_STOP) : COAST_S;
			coast = { v, takes: Math.max(0.05, takes), end };
			// Its first frame goes as far as it would have since the finger lifted, so that the view
			// does not stand still for a frame between the finger and the coast. (Not from later than
			// now, whatever the event's clock said.)
			if (!last) last = Math.min(at, performance.now());
			request();
		} else if (!coast) rest();
	}

	/** Wherever the view was slid to, it goes back from there, if it is left alone for a while. */
	function rest() {
		clearTimeout(idle);
		if (pan && !drift) idle = setTimeout(goBack, IDLE_S * 1000);
	}

	let idle: ReturnType<typeof setTimeout> | undefined;
	function goBack() {
		if (!pan || drift || coast || down) return;
		const far = Math.abs(pan) / Math.max(panMax, -panMin, 1);
		drift = { from: pan, t: 0, takes: DRIFT_S + DRIFT_FAR_S * far };
		request();
	}

	function onPointerDown(event: PointerEvent) {
		if (lost || event.button !== 0 || !event.isPrimary) return;
		down = { x: event.clientX, y: event.clientY, id: event.pointerId };
		// A finger on the window stops the view where it is, for as long as it stays there.
		if (event.pointerType !== 'mouse') {
			down.caught = !!coast && Math.abs(coast.v) > CATCH_MIN;
			drift = coast = undefined;
			trail = [{ t: event.timeStamp, x: event.clientX }];
		}
		clearTimeout(idle);
		const control = controlAt(under(event));
		if (!control?.turn) return;
		turning = { control, id: event.pointerId, y: event.clientY, turned: false };
		// The press stays the knob's however far from it the drag goes.
		canvas.setPointerCapture(event.pointerId);
	}

	/** A finger that came down on a part that turns is turning it, not scrolling the page. */
	function onTouchStart(event: TouchEvent) {
		if (turning && event.cancelable) event.preventDefault();
	}

	function onPointerUp(event: PointerEvent) {
		// Another finger that came and went while one was on the window is no part of what it does.
		if (down && event.pointerId !== down.id) return;
		const start = down;
		const turned = turning?.turned || !!panning;
		down = undefined;
		letGo(event.timeStamp);
		if (lost || !start || turned || start.caught) return;
		// A finger that moved was sliding the view (or meant to), not tapping. A mouse does not slide
		// the view, so a click that wandered on its way up is still a click on what it went down on,
		// as long as it comes up on that same thing (or hardly moved): taken off it, it is let go of,
		// as a button is. (On what it went down on, not where it came up: what is under the pointer
		// leans out, and a short wander can take it off the edge of a small thing.)
		const mouse = event.pointerType === 'mouse';
		const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
		let hit: Intersection | undefined;
		if (mouse) {
			hit = under({ clientX: start.x, clientY: start.y });
			const what = (h: Intersection | undefined) => linkAt(h)?.href ?? controlAt(h) ?? itemAt(h) ?? h?.object;
			if (moved > 10 && what(under(event)) !== what(hit)) return;
		} else {
			if (moved > 10) return;
			hit = fingered(event);
		}
		const control = controlAt(hit);
		const item = itemAt(hit);
		// A tap on a link printed on what is held follows it, and leaves the object out.
		const link = linkAt(hit);
		if (link) {
			window.open(link.href, '_blank', 'noopener,noreferrer');
			return;
		}
		// So does a tap on a part of it that does something of its own, if it does.
		if (hit && pressAt(hit)?.(hit)) {
			request();
			return;
		}
		// With something held, a tap anywhere else (the object included) puts it back, unless it is in
		// the middle of something.
		if (held) {
			if (!held.works?.busy?.()) host?.onTap(null);
		}
		else if (control) {
			// A tap on a working part works it, where it is.
			if (event.pointerType !== 'mouse' && control.touch) control.touch();
			else control.tap();
			request();
		} else if (item) host?.onTap(item.item.id);
	}

	function onPointerMove(event: PointerEvent) {
		if (lost) return;
		if (turning?.id === event.pointerId) {
			while (Math.abs(event.clientY - turning.y) >= CLICK_PX) {
				const by = event.clientY > turning.y ? 1 : -1;
				turning.y += by * CLICK_PX;
				turning.turned = true;
				turning.control.turn?.(by);
			}
			if (turning.turned) request();
			return;
		}
		if (event.pointerType !== 'mouse') {
			if (down?.id !== event.pointerId) return;
			// Every place the finger was since the last event, where the browser kept them: a quick
			// flick may be most of the way through before it has gone far enough to slide the view.
			const between = event.getCoalescedEvents?.() ?? [];
			for (const was of between.length ? between : [event]) trail.push({ t: was.timeStamp, x: was.clientX });
			while (trail.length > 1 && trail[0].t < event.timeStamp - COAST_TRAIL_S * 1000) trail.shift();
			// With something held there is nothing to slide: a touch there puts it back.
			if (!panning && !held && Math.abs(event.clientX - down.x) > PAN_SLOP) {
				// From PAN_SLOP out from where the finger came down: the view takes up at once what
				// the finger has gone past that, and only the slop itself is lost.
				panning = { id: event.pointerId, x: down.x + Math.sign(event.clientX - down.x) * PAN_SLOP, from: pan };
				canvas.setPointerCapture(event.pointerId);
			}
			if (panning) {
				const want = panning.from + event.clientX - panning.x;
				pan = Math.min(panMax, Math.max(panMin, want));
				// Pushed past the end of the wall, the view stays at it, and comes back off it the
				// moment the finger turns back, not once the finger is back where the view stopped.
				if (pan !== want) {
					panning.from = pan;
					panning.x = event.clientX;
				}
				follow();
			}
			return;
		}
		const hit = under(event);
		const item = itemAt(hit);
		// Whatever a tap would pick up, or do something else with, leans out under the pointer.
		const over = held ? (item === held ? item : undefined) : item;
		// The pointer is a hand over what a tap would do something with. With something held, a tap
		// anywhere puts it back, so there the hand is kept for a link printed on it, and for a part
		// that a press does something else with, unless the part says it is plain (userData.plain:
		// a sheet of the pad, which is pressed to tear it off, but is a hand only over its links).
		const pressed = pressAt(hit) && !hit?.object.userData.plain;
		canvas.style.cursor = (held ? linkAt(hit) || pressed : item || controlAt(hit)) ? 'pointer' : '';
		rattle(linkAt(hit) && hit!.object.userData.rattle ? hit!.object : undefined);
		if (over !== hovered) {
			hovered = over;
			request();
		}
	}

	// The wheel, over a part that turns, turns it instead of scrolling the page: a click for every
	// WHEEL_PX it would have scrolled, which is two to a notch of most wheels.
	const WHEEL_PX = 50;
	let wheeled: { control: Control; by: number } | undefined;

	function onWheel(event: WheelEvent) {
		if (lost) return;
		const control = controlAt(under(event));
		if (!control?.turn || event.ctrlKey) {
			wheeled = undefined;
			return;
		}
		event.preventDefault();
		if (wheeled?.control !== control) wheeled = { control, by: 0 };
		// Some browsers count in lines or pages instead of pixels.
		const unit = event.deltaMode === 1 ? 100 / 3 : event.deltaMode === 2 ? height : 1;
		wheeled.by += event.deltaY * unit;
		while (Math.abs(wheeled.by) >= WHEEL_PX) {
			const by = wheeled.by > 0 ? 1 : -1;
			wheeled.by -= by * WHEEL_PX;
			control.turn(by);
		}
		request();
	}

	function onPointerLeave(event: PointerEvent) {
		if (down && event.pointerId !== down.id) return;
		down = undefined;
		letGo(event.timeStamp);
		rattle(undefined);
		if (hovered) {
			hovered = undefined;
			request();
		}
	}

	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('touchstart', onTouchStart, { passive: false });
	canvas.addEventListener('wheel', onWheel, { passive: false });
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerLeave);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerleave', onPointerLeave);

	step('buildUnit()');
	await deepBreath();
	await buildUnit();
	await deepBreath();
	made('rack');

	return {
		/** Bring an object forward (by id), or put whatever is held back (null). */
		pick(id: string | null) {
			held = placed.find(
				(p) => p.item.id === id && p.group.visible && !p.item.fixed && !p.item.link && !p.item.rides
			);
			if (held) hold(held);
			request();
		},
		/**
		 * The room as it is in the window now, as lines: a box round each thing in it, the rack and
		 * its shelves, and the corners of the room. It is to be asked for once the room has been
		 * drawn, which is what stands everything where it goes.
		 */
		outline(): Outline {
			const NEAR = -0.2; // in front of the camera by this much, or it is not drawn
			const at = new Vector3();
			const flat = (point: Vector3): [number, number] => {
				at.copy(point).applyMatrix4(camera.projectionMatrix);
				return [Math.round(((at.x + 1) / 2) * width), Math.round(((1 - at.y) / 2) * height)];
			};
			/** A line between two points of the world: as much of it as is in front of the camera. */
			const line = (from: Vector3, to: Vector3) => {
				const a = from.clone().applyMatrix4(camera.matrixWorldInverse);
				const b = to.clone().applyMatrix4(camera.matrixWorldInverse);
				if (a.z > NEAR && b.z > NEAR) return [];
				if (a.z > NEAR) a.lerp(b, (a.z - NEAR) / (a.z - b.z));
				else if (b.z > NEAR) b.lerp(a, (b.z - NEAR) / (b.z - a.z));
				return [[flat(a), flat(b)]];
			};
			const shape = (id: string, on: string, lines: [number, number][][]) => {
				const ends = lines.flat();
				return {
					id,
					on,
					d: lines.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join(''),
					x: Math.min(...ends.map((end) => end[0])),
					y: Math.min(...ends.map((end) => end[1]))
				};
			};
			/** The edges of a box that has been moved and turned by `by`. What is flat is one sheet. */
			const edges = (box: Box3, by: Matrix4) => {
				const size = box.getSize(new Vector3()).toArray();
				const thin = size.findIndex((side) => side < 0.02);
				const corner = (n: number) =>
					new Vector3(
						n & 1 ? box.max.x : box.min.x,
						n & 2 ? box.max.y : box.min.y,
						n & 4 ? box.max.z : box.min.z
					).applyMatrix4(by);
				const lines: [number, number][][] = [];
				for (let n = 0; n < 8; n++) {
					for (const axis of [0, 1, 2]) {
						// Each edge once, from its lower end; of a sheet, only the edges of one face.
						if (n & (1 << axis) || axis === thin || (thin >= 0 && n & (1 << thin))) continue;
						lines.push(...line(corner(n), corner(n | (1 << axis))));
					}
				}
				return lines;
			};
			const shapes: Outline['shapes'] = [];
			scene.updateMatrixWorld();
			for (const p of placed) {
				// Not what is kept inside something else, which has a box of its own.
				if (!p.group.visible || p.item.rides) continue;
				shapes.push(shape(p.item.id, p.item.id, edges(p.box, p.group.matrixWorld)));
			}
			// The rack, from the floor to its top, and each of its shelves.
			const half = FULL_WIDTH / 2;
			const rack = edges(new Box3(new Vector3(-half, -unitHeight(), 0), new Vector3(half, shelfY(0), DEPTH)), unit.matrixWorld);
			for (let i = 1; i < SHELVES; i++) {
				const y = shelfY(i);
				rack.push(...edges(new Box3(new Vector3(-half, y, 0), new Vector3(half, y, DEPTH)), unit.matrixWorld));
			}
			shapes.push(shape('rack', 'rack', rack));
			// The room: where its walls and floor meet, the openings in them, and what stands in it.
			const within = room.group.matrixWorld;
			const walls = room.sketch.lines.flatMap(([a, b]) =>
				line(new Vector3(...a).applyMatrix4(within), new Vector3(...b).applyMatrix4(within))
			);
			shapes.push({ ...shape('room', 'room', walls), x: -1, y: -1 });
			const still = new Matrix4();
			for (const part of room.sketch.parts) {
				shapes.push(shape(part.id, 'room', edges(new Box3().setFromObject(part.object), still)));
			}
			return { width, height, shapes: shapes.filter((one) => one.d) };
		},
		/**
		 * A copy of the canvas as it looks now, laid out exactly over it. A WebGL canvas reads back
		 * blank except straight after it is drawn, so the page transitions (#lib/capture.ts), which
		 * take a picture of the page, need this put in front of it first.
		 */
		canvas,
		snapshot(): HTMLCanvasElement {
			const copy = document.createElement('canvas');
			copy.width = canvas.width;
			copy.height = canvas.height;
			copy.style.cssText = `position:fixed;top:0;left:0;width:${width}px;height:${height}px;`;
			renderer.render(scene, camera);
			copy.getContext('2d')?.drawImage(canvas, 0, 0);
			return copy;
		},
		/** Compile the scene's shaders without blocking the page, then draw it once. */
		async warm() {
			layout();
			// The picture the tray reflects is not drawn as the screen is (and is lit by less: what
			// lights are in the rack are out of it), so whatever is in it needs shaders of its own.
			// They are started first, and are ready, or nearly, when the screen's are: compiled when
			// that picture is taken, they would hold everything up one at a time.
			renderer.setRenderTarget(surroundings);
			emptied(() => renderer.compile(scene, camera));
			renderer.setRenderTarget(null);
			step('renderer.compileAsync()');
			await renderer.compileAsync(scene, camera);
			// The pictures things are printed and painted with are handed to the graphics card one
			// at a time, with a breath between. Left to the first draw, they would all go in that
			// one go, which is most of what made it a long one.
			const pictures = new Set<Texture>();
			scene.traverse((o) => {
				const of = (o as Mesh).material;
				for (const material of Array.isArray(of) ? of : of ? [of] : []) {
					for (const value of Object.values(material)) {
						const picture = value as Texture | null;
						if (!picture?.isTexture || !picture.image) continue;
						// Not what is drawn into (it has no picture to hand over), nor a video, which is
						// handed over frame by frame as it plays.
						if (picture.isRenderTargetTexture || (picture as { isVideoTexture?: boolean }).isVideoTexture) continue;
						if ((picture as { isCubeTexture?: boolean }).isCubeTexture) continue;
						pictures.add(picture);
					}
				}
			});
			step('renderer.initTexture()', pictures.size);
			for (const picture of pictures) {
				await deepBreath();
				if (lost) break;
				renderer.initTexture(picture);
				made();
			}
			// A full draw, which is what stands the objects on their shelves.
			step('renderer.render()');
			await deepBreath();
			draw(performance.now());
			await deepBreath();
			reflect();
			await deepBreath();
			draw(performance.now());
		},
		/**
		 * Stop drawing, or start again. The curtain that falls from in front of the scene (see
		 * #lib/PersonalLink.svelte) is drawn over it, and a phone cannot draw both at once at any
		 * speed: the scene stands as it was last drawn until the curtain has gone.
		 */
		still(on: boolean) {
			stilled = on;
			if (!on) request();
		},
		/** Put the scene on a page, inside `element`, drawn before this returns. */
		attach(element: HTMLElement, page: Host) {
			host = page;
			element.append(canvas);
			if (lost) {
				page.onLost();
				return;
			}
			if (stats) element.append(stats.readout);
			resizing.observe(canvas);
			for (const works of working) works.start(redraw);
			layout();
			drawNow();
		},
		/** Take the scene off its page, with everything back on the shelf, and keep it for later. */
		detach() {
			host = undefined;
			cancelAnimationFrame(frame);
			frame = 0;
			last = 0;
			resizing.disconnect();
			for (const works of working) works.stop();
			canvas.remove();
			stats?.readout.remove();
			// Everything goes back to where it stands.
			recast = true;
			held = hovered = undefined;
			clearTimeout(idle);
			panning = drift = coast = undefined;
			trail = [];
			pan = 0;
			for (const p of placed) p.t = p.nudge = 0;
		}
	};
}
