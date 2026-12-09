// The two cassettes' cases, one lying on the other, on the shelf in front of the trophy (see
// trophy.ts), and how a cassette goes from a case to the player in the rack below (see
// cassette.ts) and back. The album's cassette starts in the player, paused on one of its tracks
// picked at random, and its case starts empty; the podcast's starts in its case.
//
// A cassette is not part of its case: it is a thing of its own, which is in one case or the other
// or in the player. One carries a podcast, which the player plays (see playback.ts); the other
// carries an album, which it plays the same way. A press on a case that is held plays what is in it:
// the case opens, the cassette comes out of it and goes into the player, and the case is shut and
// put back. If the player already has a cassette in it, that one comes out first, and goes into
// the case in its place, which need not be the case it came from: so the cassettes can end up in
// each other's cases. A press on an empty case takes the cassette out of the player and puts it in
// that case. The player's eject key does the same without being told which: the empty case is picked
// up, takes the cassette, and is put back.

import {
	BoxGeometry,
	CatmullRomCurve3,
	CircleGeometry,
	CylinderGeometry,
	ExtrudeGeometry,
	Group,
	MeshStandardMaterial,
	Object3D,
	Quaternion,
	Shape,
	Vector3
} from 'three';
import { catalogue } from '../catalogue.ts';
import { box, dark, mesh, printed } from '../parts.ts';
import type { Placement, Works } from '../types.ts';
import * as playback from './playback.ts';
// The tracks of A Perelithian Liaison, in their order, made from the album as it was mixed.
import sigil1 from '#lib/assets/tapes/sigil-1.mp3';
import sigil2 from '#lib/assets/tapes/sigil-2.mp3';
import sigil3 from '#lib/assets/tapes/sigil-3.mp3';
import sigil4 from '#lib/assets/tapes/sigil-4.mp3';
import sigil5 from '#lib/assets/tapes/sigil-5.mp3';
import sigil6 from '#lib/assets/tapes/sigil-6.mp3';
// The cards' pictures, made from the originals by tape-originals/make.cjs: each cover upright, and
// the one spine there is a picture of, upright as well, as long as the cover is tall.
import sigilCover from '#lib/assets/tapes/sigil-cover.webp';
import sigilSpine from '#lib/assets/tapes/sigil-spine.webp';
import yuleCover from '#lib/assets/tapes/yule-cover.webp';
import yuleSpine from '#lib/assets/tapes/yule-spine.webp';
import sansitaSwashed from '@fontsource-variable/sansita-swashed/files/sansita-swashed-latin-wght-normal.woff2?url';

// The typeface Yule Swoon's spine is lettered in.
const SWASHED = 'Tape Sansita Swashed';

// The tapes are made to the scale of the player in the rack below them (see cassette.ts), which
// is bigger than the room's: a cassette is 100 mm by 64, and it has to fill that player's door,
// which makes a metre this many units.
export const METRE = 2.89;
// A cassette's case as it lies on its back: this long, this far from its spine to the edge it
// opens at, and this thick. It is clear, and its plastic is this thick. Inside is the card, which
// is the cover under the lid and folds round to be the spine, and the cassette under that, which
// it fits closely, as a real one does: half a millimetre to spare at its ends and over it, and
// three quarters at its sides. With room to spare, the eye goes past the cassette through the
// clear plastic, and the case looks empty.
// Both are made this much bigger than that, case and cassette alike, to be seen better.
const SIZE = 1.1;
const CASE = { long: 0.104, short: 0.0675, thick: 0.016, shell: 0.0015 };
for (const key of ['long', 'short', 'thick', 'shell'] as const) CASE[key] *= METRE * SIZE;
/** The cassette itself: 100 mm by 63, and 12 thick, made as much bigger as its case is. */
export const CASSETTE = { long: 0.1 * METRE * SIZE, short: 0.063 * METRE * SIZE, thick: 0.012 * METRE * SIZE };
// Where its reels' hubs are, from its middle: this far either way along it, and this far from the
// middle toward the edge away from the tape's (as its label is printed: see `cassette`).
// A real one's hubs are 42.5 mm apart.
export const HUB = { x: 0.2125 * CASSETTE.long, z: -0.12 * CASSETTE.short };
// A reel's hub, as it shows on either face: a white ring 18 mm across, round a toothed hole 8 mm
// across, as radii, as a share of the cassette's width (63 mm).
const HUB_RING = 9 / 63;
export const HUB_HOLE = 4 / 63;

/**
 * Print a face's reels, whose hubs are `middle` down it: the window between them, with the tape
 * wound on them showing through it, and a round hole for each hub. The hubs are not printed: they
 * turn, and are things of their own (see `hubs`). The tape on the first reel is wound fuller than
 * on the second.
 */
function reels(c: CanvasRenderingContext2D, W: number, H: number, middle: number) {
	const hubs = [0.5 - HUB.x / CASSETTE.long, 0.5 + HUB.x / CASSETTE.long].map((x) => x * W);
	const hole = H * HUB_RING * 1.12; // in the face, round each hub
	const pane = { left: W * 0.36, right: W * 0.64, top: middle - H * 0.13, bottom: middle + H * 0.13 };
	const openings = () => {
		c.beginPath();
		c.rect(pane.left, pane.top, pane.right - pane.left, pane.bottom - pane.top);
		for (const x of hubs) {
			c.moveTo(x + hole, middle);
			c.arc(x, middle, hole, 0, 2 * Math.PI);
		}
	};
	c.save();
	openings();
	c.fillStyle = '#0d0d0f';
	c.fill();
	c.clip();
	hubs.forEach((x, i) => {
		c.fillStyle = '#3a2a1e';
		c.beginPath();
		c.arc(x, middle, H * (i ? 0.2 : 0.3), 0, 2 * Math.PI);
		c.fill();
	});
	c.restore();
}

// A hub as it shows through its hole: a white ring round a toothed hole, which the case's spindles
// and the player's go into. Printed once, and shared by every hub there is.
let hubFace: MeshStandardMaterial | undefined;
function hubMaterial() {
	if (hubFace) return hubFace;
	const canvas = document.createElement('canvas');
	const P = (canvas.width = canvas.height = 256);
	const c = canvas.getContext('2d')!;
	const r = P / 2;
	const hole = (r * HUB_HOLE) / HUB_RING;
	c.translate(r, r);
	c.fillStyle = '#e6e1d4';
	c.fillRect(-r, -r, P, P);
	c.fillStyle = '#1b1b1d';
	c.beginPath();
	c.arc(0, 0, hole, 0, 2 * Math.PI);
	c.fill();
	// Its teeth, standing in from the edge of its hole.
	c.fillStyle = '#e6e1d4';
	for (let i = 0; i < 6; i++) {
		c.save();
		c.rotate((i / 6) * 2 * Math.PI);
		c.fillRect(hole * 0.6, -hole * 0.16, hole * 0.45, hole * 0.32);
		c.restore();
	}
	hubFace = new MeshStandardMaterial({ map: printed(canvas), roughness: 0.5 });
	return hubFace;
}

/**
 * A cassette's two reels, each a hub that shows through both its faces, to be turned about y as
 * the tape is wound from one to the other. The first, which is wound fuller, is on the left as
 * its label is read.
 */
function hubs() {
	const r = HUB_RING * CASSETTE.short;
	const disc = new CircleGeometry(r, 48);
	const proud = CASSETTE.thick / 2 + 0.0003; // just clear of the face, under the case's lid
	return [-1, 1].map((side) => {
		const reel = new Group();
		reel.position.set(side * HUB.x, 0, HUB.z);
		for (const face of [1, -1]) {
			const hub = mesh(disc, hubMaterial(), 0, face * proud, 0);
			hub.rotation.x = -face * (Math.PI / 2);
			hub.castShadow = false;
			reel.add(hub);
		}
		return reel;
	});
}
const CARD = 0.0005; // the card's thickness
const PX = 2400; // of a printed panel, per world unit
const clear = new MeshStandardMaterial({ color: 0xf2f6f7, roughness: 0.08, transparent: true, opacity: 0.2 });
// Where the clear plastic is moulded thick, as the tray's spindles are: the same, but showing more.
const moulded = new MeshStandardMaterial({ color: 0xeef3f5, roughness: 0.12, transparent: true, opacity: 0.5 });
const lettered = (px: number) => `600 ${px}px system-ui, sans-serif`;

/**
 * A panel of the card, `w` by `h` (world units), as a material, with whatever `print` draws on it,
 * at `px` to the unit.
 */
function panel(w: number, h: number, print: (c: CanvasRenderingContext2D, W: number, H: number) => void, px = PX) {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(w * px);
	canvas.height = Math.round(h * px);
	print(canvas.getContext('2d')!, canvas.width, canvas.height);
	return new MeshStandardMaterial({ map: printed(canvas), roughness: 0.75 });
}

interface Card {
	/** The sticker on the cassette: its ground, its lettering, and a band of colour. */
	ground: string;
	ink: string;
	block: string;
	/** The cassette's plastic. */
	shell: string;
	/**
	 * The case's card: the picture on its cover, and on its spine if there is one; where there is
	 * not, its name in `ink` on `ground`, or on `behind`, a picture lying along the spine, and
	 * outlined in white over that. `inside` is the colour of the card's back.
	 */
	cover: string;
	spine?: string;
	behind?: string;
	name: string;
	card: { ground: string; ink: string; inside: string; face?: string };
	/** The podcast on the cassette, if it carries one: the address of its feed. */
	feed?: string;
	/** The album on the cassette, if it carries one: its tracks, in their order. */
	tracks?: playback.Recording[];
	/** The cassette starts in the player, not in its case. */
	inPlayer?: boolean;
}

/** The cards' pictures, once fetched. */
const pictures = new Map<string, HTMLImageElement>();

/** Fetch the cards' pictures. Whatever cannot be had is done without: a block of colour stands in. */
export async function loadTapes() {
	const face = new FontFace(SWASHED, `url(${sansitaSwashed})`, { weight: '300 900' });
	const lettering = face.load().then((loaded) => void document.fonts.add(loaded));
	const urls = CARDS.flatMap((card) => [card.cover, card.spine ?? [], card.behind ?? []].flat());
	await Promise.allSettled([
		lettering,
		...urls.map((url) => {
			const picture = Object.assign(new Image(), { src: url });
			return picture.decode().then(() => pictures.set(url, picture));
		})
	]);
}

/**
 * Draw an upright picture on a panel that lies along the case, its top to the left, as the cover
 * and spine are both read. A picture that is wider than it is tall was made lying along the case
 * already, and is drawn as it is.
 */
function along(c: CanvasRenderingContext2D, W: number, H: number, picture: HTMLImageElement) {
	if (picture.naturalWidth > picture.naturalHeight) return c.drawImage(picture, 0, 0, W, H);
	c.save();
	c.translate(0, H);
	c.rotate(-Math.PI / 2);
	c.drawImage(picture, 0, 0, H, W);
	c.restore();
}

/**
 * A cassette, lying on its back with its label up, its middle on its origin, and the edge where
 * the tape shows (which goes in first) toward +z. Its label is printed in its case's colours, with
 * its name on it, so that one in the other's case can be seen to be.
 */
function cassette(title: string, card: Card) {
	const label = panel(CASSETTE.long, CASSETTE.short, (c, W, H) => {
		// The top of the label is the far edge from the tape's.
		c.fillStyle = card.shell;
		c.fillRect(0, 0, W, H);
		// Where the heads go in, along the bottom: a step in the shell, with a hole each side.
		c.fillStyle = 'rgba(0, 0, 0, 0.2)';
		c.beginPath();
		c.moveTo(W * 0.22, H);
		c.lineTo(W * 0.26, H * 0.74);
		c.lineTo(W * 0.74, H * 0.74);
		c.lineTo(W * 0.78, H);
		c.fill();
		c.fillStyle = '#0b0b0c';
		for (const x of [0.3, 0.7]) {
			c.beginPath();
			c.arc(W * x, H * 0.87, H * 0.04, 0, 2 * Math.PI);
			c.fill();
		}
		// The sticker, and on it the name and a band of colour.
		const edge = W * 0.06;
		const top = H * 0.06;
		const bottom = H * 0.68;
		c.fillStyle = card.ground;
		c.fillRect(edge, top, W - 2 * edge, bottom - top);
		c.fillStyle = card.ink;
		c.font = lettered(H * 0.09);
		c.textBaseline = 'top';
		c.fillText(title, edge * 1.6, top + H * 0.04);
		c.fillStyle = card.block;
		c.fillRect(edge, bottom - H * 0.08, W - 2 * edge, H * 0.05);
		// The window and the hubs, through the sticker.
		reels(c, W, H, H / 2 + (HUB.z / CASSETTE.short) * H);
	});
	// The other side, which lies on the tray: no sticker, but the same window and hubs, which the
	// tray's spindles go into. It is printed as it faces down, so the edge the tape shows at (+z) is
	// at the top of it.
	const underside = panel(CASSETTE.long, CASSETTE.short, (c, W, H) => {
		c.fillStyle = card.shell;
		c.fillRect(0, 0, W, H);
		c.fillStyle = 'rgba(0, 0, 0, 0.2)';
		c.beginPath();
		c.moveTo(W * 0.22, 0);
		c.lineTo(W * 0.26, H * 0.26);
		c.lineTo(W * 0.74, H * 0.26);
		c.lineTo(W * 0.78, 0);
		c.fill();
		reels(c, W, H, H / 2 - (HUB.z / CASSETTE.short) * H);
	});
	const plastic = new MeshStandardMaterial({ color: card.shell, roughness: 0.45 });
	const g = new Group();
	g.add(mesh(new BoxGeometry(CASSETTE.long, CASSETTE.thick, CASSETTE.short), [plastic, plastic, label, underside, plastic, plastic]));
	g.userData.reels = hubs();
	g.add(...g.userData.reels);
	// What the player plays when this is in it.
	g.userData.feed = card.feed;
	g.userData.tracks = card.tracks;
	if (card.feed) playback.carries(card.feed);
	return g;
}

// --- Moving the cassettes -----------------------------------------------------------------------

/** One of the cases, as the moves need it. */
interface Case {
	/** What it is in the catalogue. */
	id: string;
	/** The case itself, which what comes out of it goes round. */
	group: Group;
	/** Its lid's hinge: turned about x to open it. */
	lid: Group;
	/**
	 * Where a cassette is in it, which is in the lid, and where one is once it has been slid out of
	 * the open lid, past its free edge, on its way in or out.
	 */
	slot: Object3D;
	out: Object3D;
	/** The cassette in it, if there is one. */
	holds?: Object3D;
	/** How far it is from where it is kept (0) to being held (1). */
	lifted: number;
}

/** The player, as the moves need it. */
const player: {
	/** Its door's hinge: turned about x to open it. */
	door?: Group;
	/**
	 * Where a cassette is in it; where one is, standing up in the open door, on its way in or out;
	 * and where one waits, out of the way, while another goes in.
	 */
	seat?: Object3D;
	mouth?: Object3D;
	aside?: Object3D;
	holds?: Object3D;
} = {};
const cases: Case[] = [];

// A case opens as far as stands its lid square to it, and a little past: the cassette, which is held
// in the lid, comes up with it, out of the tray. The lid turns on a pin at each end of the tray,
// level with the top of its bottom and this far in from the outside of the spine, so that the open
// lid stands in the end of the tray, and does not come away from it.
const HINGE = 0.0045 * METRE * SIZE;
const LID_OPEN = 1.65; // radians
const DOOR_OPEN = 0.45;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const HOME = new Vector3();
const SQUARE = new Quaternion();

/** Something moving: what it is, how far through (0 to 1) and how many seconds it takes. */
interface Tween {
	key: object;
	t: number;
	takes: number;
	apply: (e: number) => void;
}
/** Something that starts this many seconds into a run of moves. */
interface Step {
	at: number;
	go: () => void;
}
let clock = 0;
let steps: Step[] = [];
let tweens: Tween[] = [];
// The case whose run of moves has ended, which is to be put back.
let finished: Case | undefined;
// The case the eject key is sending the player's cassette to: it has yet to be asked for, and
// then it is on its way up, and is pressed, as if by hand, when it gets there.
let wanted: Case | undefined;
let fetching: Case | undefined;
// The cassette that starts in the player, built with its case, which is built first: it waits
// here for the player.
let waiting: Object3D | undefined;

const busy = () => steps.length > 0 || tweens.length > 0;

/** Set `key` moving, finishing whatever move it was already in the middle of. */
function start(key: object, takes: number, apply: (e: number) => void) {
	const was = tweens.findIndex((tween) => tween.key === key);
	if (was >= 0) {
		tweens[was].apply(1);
		tweens.splice(was, 1);
	}
	tweens.push({ key, t: 0, takes, apply });
}

/** Move a cassette from wherever it is to `to`, which it is then kept in and goes with. */
function move(tape: Object3D, to: Object3D, takes: number) {
	return () => {
		to.attach(tape);
		// A press on it is now a press on whatever it is in.
		const { item, press } = to.userData;
		tape.traverse((o) => {
			o.userData.item = item;
			o.userData.press = press;
		});
		const from = tape.position.clone();
		const turned = tape.quaternion.clone();
		start(tape, takes, (e) => {
			tape.position.lerpVectors(from, HOME, e);
			tape.quaternion.slerpQuaternions(turned, SQUARE, e);
		});
	};
}

const DOWN = new Vector3(0, -1, 0);
// The ways out past the case's edges, in its own frame: its ends, its free edge, and its spine.
const EDGES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 0, -1), new Vector3(0, 0, 1)];
const way = new CatmullRomCurve3([new Vector3(), new Vector3(), new Vector3(), new Vector3()], false, 'centripetal');
const seen = new Vector3();

/**
 * Fly a cassette between a case and the player, either way, as `move` does, but round the case:
 * the player is behind it and below it, and a straight line would go through it, or through its
 * open lid, which stands out from it toward the viewer. The way keeps in front of the case (the
 * side its cover is on, which is to the viewer), high enough to clear the lid, until it is past
 * whichever edge of the case is lowest; then it goes round behind it, and so to the player.
 */
function fly(tape: Object3D, to: Object3D, takes: number, around: Object3D, toCase: boolean) {
	return () => {
		to.attach(tape);
		const { item, press } = to.userData;
		tape.traverse((o) => {
			o.userData.item = item;
			o.userData.press = press;
		});
		const turned = tape.quaternion.clone();
		around.updateWorldMatrix(true, false);
		// The edge that is lowest as the case is held.
		const down = DOWN.clone().transformDirection(around.matrixWorld.clone().invert());
		const edge = EDGES.reduce((best, e) => (e.dot(down) > best.dot(down) ? e : best));
		// Far enough past it for the cassette, whichever way it is turned.
		const clear = Math.hypot(CASSETTE.long, CASSETTE.short) / 2 + 0.03;
		const past = (edge.x ? CASE.long : CASE.short) / 2 + clear;
		const front = around.localToWorld(edge.clone().multiplyScalar(past).setY(CASE.short + clear));
		const behind = around.localToWorld(edge.clone().multiplyScalar(past).setY(-clear));
		const [first, second] = toCase ? [behind, front] : [front, behind];
		const from = tape.getWorldPosition(new Vector3());
		start(tape, takes, (e) => {
			to.updateWorldMatrix(true, false);
			way.points[0].copy(from);
			way.points[1].copy(first);
			way.points[2].copy(second);
			to.getWorldPosition(way.points[3]);
			tape.position.copy(to.worldToLocal(way.getPoint(e, seen)));
			tape.quaternion.slerpQuaternions(turned, SQUARE, e);
		});
	};
}

/** Open or shut a hinge. */
function swing(hinge: Group, to: number, takes: number) {
	return () => {
		const from = hinge.rotation.x;
		start(hinge, takes, (e) => (hinge.rotation.x = from + (to - from) * e));
	};
}

function advance(by: number) {
	for (const tween of tweens) {
		tween.t = Math.min(1, tween.t + by / tween.takes);
		tween.apply(ease(tween.t));
	}
	tweens = tweens.filter((tween) => tween.t < 1);
}

/** Move everything on by `dt` seconds: true if anything moved. */
function tick(dt: number) {
	if (!busy()) return false;
	const until = clock + dt;
	while (steps.length && steps[0].at <= until) {
		const step = steps.shift()!;
		advance(step.at - clock);
		clock = step.at;
		step.go();
	}
	advance(until - clock);
	clock = until;
	return true;
}

/** Whether this, and everything it is in, is drawn. */
function shown(o: Object3D | null) {
	for (; o; o = o.parent) if (!o.visible) return false;
	return true;
}

/**
 * A press on a case: true if it does something with it (or is in the middle of doing something,
 * and so ignores it), false if it is to be put back as anything else would be.
 */
function press(held: Case): boolean {
	if (busy()) return true;
	wanted = fetching = undefined;
	const { door, seat, mouth, aside } = player;
	if (held.lifted < 0.99 || !door || !seat || !mouth || !aside || !shown(door)) return false;
	const coming = held.holds;
	const going = player.holds;
	if (!coming && !going) return false;
	const plan: Step[] = [];
	const at = (time: number, go: () => void) => plan.push({ at: time, go });
	let end: number;
	const box = held.group;
	// What was playing stops at once. What is to play is told now, while the press is being dealt
	// with, and starts when its cassette is in and the door has shut on it.
	if (going) playback.ejected();
	if (coming) playback.coming(coming.userData.feed, coming.userData.tracks);
	at(0, swing(held.lid, LID_OPEN, 0.45));
	if (coming && !going) {
		// Out of the case and into the player.
		at(0.45, move(coming, held.out, 0.3));
		at(0.5, swing(door, DOOR_OPEN, 0.3));
		at(0.75, fly(coming, mouth, 1.1, box, false));
		at(1.85, move(coming, seat, 0.3));
		at(1.85, swing(held.lid, 0, 0.35));
		at(2.15, swing(door, 0, 0.3));
		at(2.45, playback.inserted);
		end = 2.45;
	} else if (going && !coming) {
		// Out of the player and into the case.
		at(0, swing(door, DOOR_OPEN, 0.3));
		at(0.3, move(going, mouth, 0.3));
		at(0.6, fly(going, held.out, 1.1, box, true));
		at(0.6, swing(door, 0, 0.3));
		at(1.7, move(going, held.slot, 0.3));
		at(2, swing(held.lid, 0, 0.35));
		end = 2.35;
	} else {
		// The one in the player comes out and waits; the one in the case goes in; and the one that
		// came out goes into the case.
		at(0, swing(door, DOOR_OPEN, 0.3));
		at(0.3, move(going!, mouth, 0.3));
		at(0.6, move(going!, aside, 0.45));
		at(0.45, move(coming!, held.out, 0.3));
		at(1.05, fly(coming!, mouth, 1.1, box, false));
		at(2.15, move(coming!, seat, 0.3));
		at(2.15, fly(going!, held.out, 1.1, box, true));
		at(2.45, swing(door, 0, 0.3));
		at(2.75, playback.inserted);
		at(3.25, move(going!, held.slot, 0.3));
		at(3.55, swing(held.lid, 0, 0.35));
		end = 3.9;
	}
	at(end, () => (finished = held));
	held.holds = going;
	player.holds = coming;
	steps = plan.sort((a, b) => a.at - b.at);
	clock = 0;
	return true;
}

/**
 * The player's eject key: the cassette in it, if there is one, goes back into whichever case is
 * empty. What was playing stops at once.
 */
export function eject() {
	if (busy() || !player.holds || wanted || fetching) return;
	wanted = cases.find((held) => !held.holds);
	if (wanted) playback.ejected();
}

/**
 * The player's door, hinged along its bottom edge at its group's origin, which a cassette goes
 * into: this is where one sits in it, as it stands in the door, its label facing out.
 */
export function takesTapes(door: Group, seat: Vector3) {
	const standing = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
	const anchor = (x: number, y: number, z: number) => {
		const o = new Object3D();
		o.position.copy(seat).add(new Vector3(x, y, z));
		o.quaternion.copy(standing);
		door.add(o);
		return o;
	};
	// A new player has nothing in it but the cassette that starts there (below), whatever an
	// earlier build of the scene left in this module: the cassettes that were moving, and the one
	// that was in the old player, are not in this scene.
	player.holds = undefined;
	playback.ejected();
	steps = [];
	tweens = [];
	clock = 0;
	finished = wanted = fetching = undefined;
	player.door = door;
	player.seat = anchor(0, 0, 0);
	// Dropped in from above the open door, and pulled out the same way.
	player.mouth = anchor(0, CASSETTE.short * 1.1, 0);
	player.aside = anchor(0.16, CASSETTE.short * 1.7, 0.35);
	// The cassette that starts in the player is in it, its door shut, paused on a track picked at
	// random. A press on it is a press on the player, as for one that was put in.
	const tracks: playback.Recording[] | undefined = waiting?.userData.tracks;
	if (waiting && tracks?.length) {
		waiting.traverse((o) => (o.userData.press = undefined));
		player.seat.add(waiting);
		player.holds = waiting;
		playback.loaded(tracks, Math.floor(Math.random() * tracks.length));
	}
	waiting = undefined;
}

// While the scene is on a page: has it drawn again.
let redraw: ((showing?: Object3D) => boolean) | undefined;
// When the reels of the cassette in the player were last turned on (performance.now()), while
// they are turning; 0 while they are still.
let spun = 0;
// How fast the reels turn as they play, in radians a second, both alike. (A real cassette's
// fuller reel turns the slower, but the two turning differently looks wrong.) They turn to the
// left as the label is read, which is about the cassette's y.
const TURNS = 3;

/**
 * Turn the reels of the cassette in the player on, while what is on it is playing, and have the
 * scene drawn again to turn them further. Paused, they stop where they are. They go by the clock,
 * not by the scene's frames, which come only as often as something asks for one.
 */
function spin() {
	const reels: Object3D[] | undefined = player.holds?.userData.reels;
	if (!reels || !playback.turning()) {
		spun = 0;
		return;
	}
	const now = performance.now();
	// Not seen while out of view, or on its way: it is not made up for.
	const dt = spun ? Math.min((now - spun) / 1000, 0.1) : 0;
	spun = now;
	for (const reel of reels) reel.rotation.y += TURNS * dt;
	// Drawn again only while they are in view. Scrolled back into it, the scene is drawn, and this
	// goes on from there.
	if (redraw && !redraw(reels[0].children[0])) spun = 0;
}

/**
 * What the player does by itself: it moves the cassettes, and the hinges of whatever they go
 * through, and plays the one that is in it, turning its reels.
 */
export const deckWorks: Works = {
	start: (ask) => {
		redraw = ask;
		spun = 0;
		playback.start(ask);
	},
	// Taken off the page, whatever was moving is where it was going, and nothing is playing.
	stop: () => {
		redraw = undefined;
		tick(Infinity);
		clock = 0;
		finished = wanted = fetching = undefined;
		playback.stop();
	},
	tick: (dt) => {
		spin();
		return tick(dt);
	},
	dim: playback.dim,
	picks: () => {
		fetching = wanted ?? fetching;
		const id = wanted?.id;
		wanted = undefined;
		return id;
	}
};

// --- The cases ----------------------------------------------------------------------------------

/**
 * A cassette's case, with its cassette in it, lying on its back with its spine to the front, as a
 * book would with its title the right way up: the top of its cover is to the left. Its card has
 * the tape's picture on its cover, and its name, or its own picture of it, on the spine. It opens
 * as a real one does: the lid is the top and the spine, with a lip under the cassette's edge, and
 * turns on a pin through each end of the tray, a little in from the spine. The cassette is held in
 * the lid, under the cover, so that opening the case stands the cassette up out of the tray, to be
 * slid out past the lid's free edge.
 */
function tape(index: number, title: string, card: Card) {
	return () => {
		const g = new Group();
		const { long: L, short: S, thick: T, shell: E } = CASE;
		const w = L - 2 * E;
		// The pictures are printed as sharp as they were made, along the case.
		const front = pictures.get(card.cover);
		const cover = panel(
			w,
			S - 2 * E,
			(c, W, H) => {
				if (front) return along(c, W, H, front);
				// Without its picture, a block of colour stands in for it, with the tape's name under it.
				c.translate(0, H);
				c.rotate(-Math.PI / 2);
				const edge = H * 0.1;
				c.fillStyle = card.card.ground;
				c.fillRect(0, 0, H, W);
				c.fillStyle = card.block;
				c.fillRect(edge, edge, H - 2 * edge, H - 2 * edge);
				c.fillStyle = card.card.ink;
				c.font = lettered(H * 0.13);
				c.textBaseline = 'top';
				c.fillText(card.name, edge, H + edge * 0.4);
			},
			front ? Math.max(front.naturalWidth, front.naturalHeight) / w : PX
		);
		const back = card.spine ? pictures.get(card.spine) : undefined;
		const backdrop = card.behind ? pictures.get(card.behind) : undefined;
		const spine = panel(
			w,
			T - 2 * E,
			(c, W, H) => {
				if (back) return along(c, W, H, back);
				// The name in the middle of it, as big and as bold as fits.
				c.fillStyle = card.card.ground;
				c.fillRect(0, 0, W, H);
				if (backdrop) along(c, W, H, backdrop);
				c.font = `800 ${H * 0.66}px ${card.card.face ? `'${card.card.face}', ` : ''}system-ui, sans-serif`;
				c.textAlign = 'center';
				c.textBaseline = 'middle';
				if (backdrop) {
					// Outlined in white, as the logo's lettering is, to stand out from the picture.
					c.strokeStyle = '#ffffff';
					c.lineWidth = H * 0.14;
					c.lineJoin = 'round';
					c.strokeText(card.name, W / 2, H * 0.53, W - 2 * H);
				}
				c.fillStyle = card.card.ink;
				c.fillText(card.name, W / 2, H * 0.53, W - 2 * H);
			},
			back ? back.naturalHeight / w : front ? Math.max(front.naturalWidth, front.naturalHeight) / w : PX
		);
		const inside = new MeshStandardMaterial({ color: card.card.inside, roughness: 0.75 });

		// The clear plastic casts no shadow of its own: what is in it does.
		const plastic = (part: Object3D) => {
			part.castShadow = false;
			return part;
		};
		// The tray: the bottom, the back, and the two ends, and two toothed spindles standing up from
		// the bottom into the cassette's hubs, moulded thicker than the walls, so that they show
		// more. The bottom is cut away at the hinge where the lid's lip is (see below), and the lip
		// is the piece that was cut out of it.
		// The lip is as deep as WRAP. It is as long as the inside of the case as far in as STRAIGHT,
		// which is past the hinge: that much of it goes down through the bottom when the lid is
		// opened. From there it is cut away at 45° at each end. `edge` is its outline, from one end
		// wall to the other, as (across, from the spine) pairs.
		const WRAP = 0.2 * CASSETTE.short;
		const STRAIGHT = HINGE + 0.0005 * METRE * SIZE;
		const inner = L / 2 - E;
		const edge = [
			[-inner, 0],
			[-inner, STRAIGHT],
			[-inner + WRAP - STRAIGHT, WRAP],
			[inner - WRAP + STRAIGHT, WRAP],
			[inner, STRAIGHT],
			[inner, 0]
		] as const;
		// Both are drawn from above, with a shape's y as the case's z, and stood E thick, top at E.
		const flat = (shape: Shape, z: number) => {
			const plate = mesh(new ExtrudeGeometry(shape, { depth: E, bevelEnabled: false }), clear, 0, E, z);
			plate.rotation.x = Math.PI / 2;
			return plastic(plate);
		};
		const near = S / 2 - E; // the inside of the spine, closed
		// At the hinge, each end of the case is two layers. The inner one is the tray's: its end wall
		// goes on, half as thick, to the spine, as an ear, which the pin is through. The outer one is
		// the lid's: a cheek that closes the end of it, over the ear (see below). So the tray's own
		// end walls, and the bottom under them, stop short of the cheeks, as far from the spine as the
		// lip is deep.
		const ear = inner + E / 2; // where the two layers meet
		const short = near - WRAP - 0.0005; // where the tray's end walls stop
		const floor = new Shape().moveTo(-L / 2, -S / 2).lineTo(L / 2, -S / 2).lineTo(L / 2, short).lineTo(ear, short).lineTo(ear, near);
		for (const [x, u] of [...edge].reverse()) floor.lineTo(x, near - u);
		floor.lineTo(-ear, near).lineTo(-ear, short).lineTo(-L / 2, short).closePath();
		g.add(flat(floor, 0));
		g.add(plastic(box(L, T - 2 * E, E, clear, 0, E, -S / 2 + E / 2)));
		// Each fills its hub's hole, teeth and all, and stands half way up into the cassette.
		const SPINDLE = { r: 0.72 * HUB_HOLE * CASSETTE.short, high: 0.5 * CASSETTE.thick, teeth: 6 };
		for (const side of [-1, 1]) {
			const spindle = new Group();
			spindle.position.set(side * HUB.x, E, HUB.z);
			spindle.add(mesh(new CylinderGeometry(SPINDLE.r, SPINDLE.r, SPINDLE.high, 24), moulded, 0, SPINDLE.high / 2, 0));
			// Its teeth, standing out from it all round, to catch the hub's.
			for (let i = 0; i < SPINDLE.teeth; i++) {
				const tooth = mesh(new BoxGeometry(SPINDLE.r * 0.35, SPINDLE.high * 0.9, SPINDLE.r * 0.7), moulded);
				const turn = (i / SPINDLE.teeth) * 2 * Math.PI;
				tooth.position.set(Math.sin(turn) * SPINDLE.r * 1.15, SPINDLE.high * 0.45, Math.cos(turn) * SPINDLE.r * 1.15);
				tooth.rotation.y = turn;
				spindle.add(tooth);
			}
			// A ring round its foot, where it is moulded onto the floor: no thicker than the room under
			// the cassette, which lies on it.
			spindle.add(mesh(new CylinderGeometry(SPINDLE.r * 2, SPINDLE.r * 2.2, 0.00025, 32), moulded, 0, 0.000125, 0));
			spindle.traverse((o) => (o.castShadow = false));
			g.add(spindle);
		}
		const pivot = { y: E, z: S / 2 - HINGE };
		for (const side of [-1, 1]) {
			const long = short + S / 2 - E;
			g.add(plastic(box(E, T - 2 * E, long, clear, side * (L / 2 - E / 2), E, short - long / 2)));
			g.add(plastic(box(E / 2, T - 2 * E, near - short, clear, side * (inner + E / 4), E, (near + short) / 2)));
			// The pin, through the ear and the lid's cheek: moulded thick, so it shows.
			const pin = mesh(new CylinderGeometry(0.6 * E, 0.6 * E, 1.3 * E, 20), moulded, side * (L / 2 - E / 2), pivot.y, pivot.z);
			pin.rotation.z = Math.PI / 2;
			g.add(plastic(pin));
		}
		// The lid: the top, with the cover under it, and the spine, with the card's spine inside it.
		// `lid` is its hinge, on the pins. What it is made of is in `shut`, which is laid out from
		// the bottom of the outside of the spine.
		const lid = new Group();
		lid.position.set(0, pivot.y, pivot.z);
		const shut = new Group();
		shut.position.set(0, -pivot.y, HINGE);
		lid.add(shut);
		shut.add(plastic(box(L, E, S, clear, 0, T - E, -S / 2)));
		shut.add(mesh(new BoxGeometry(w, CARD, S - 2 * E), [inside, inside, cover, inside, inside, inside], 0, T - E - CARD / 2, -S / 2));
		shut.add(plastic(box(L, T - E, E, clear, 0, 0, -E / 2)));
		// A lip out of the bottom of the spine, under the cassette's edge, as a real case has, so that
		// the lid holds it, wrapped round its edge: closed, it makes the rest of the bottom. Open, it
		// stands up through the place it was cut out of, with the hinge end of it gone down through.
		const lip = new Shape().moveTo(-inner, -E);
		for (const [x, u] of edge) lip.lineTo(x, -E - u);
		lip.lineTo(inner, -E).closePath();
		shut.add(flat(lip, 0));
		shut.add(mesh(new BoxGeometry(w, T - 2 * E, CARD), [inside, inside, inside, inside, spine, inside], 0, T / 2, -E - CARD / 2));
		// Its cheeks, which close its ends from the spine as far as the lip goes, outside the tray's
		// ears: each is widest at the bottom, where the pin is through it, and cut away to nothing at
		// the top of the spine. They are drawn from the end, with a shape's x as the case's z.
		const cheek = new Shape().moveTo(-E, 0).lineTo(-E - WRAP, 0).lineTo(-E - WRAP, 1.5 * E).lineTo(-E, T - E).closePath();
		for (const side of [-1, 1]) {
			const plate = mesh(new ExtrudeGeometry(cheek, { depth: E / 2, bevelEnabled: false }), clear, side > 0 ? L / 2 : -ear, 0, 0);
			plate.rotation.y = -Math.PI / 2;
			shut.add(plastic(plate));
		}
		g.add(lid);

		// The cassette lies on the bottom of the tray, under the cover, its label to it and the edge
		// its tape shows at to the hinge, in the lid's own frame.
		const slot = new Object3D();
		slot.position.set(0, E + CASSETTE.thick / 2 + 0.0003, -S / 2);
		const out = new Object3D();
		out.position.copy(slot.position).setZ(-S / 2 - CASSETTE.short - 0.03);
		shut.add(slot, out);

		const held: Case = { id: `tape-${index + 1}`, group: g, lid, slot, out, lifted: 0 };
		cases[index] = held;
		// A press on any of it, or on what is in it, is a press on the case.
		const pressed = () => press(held);
		g.traverse((o) => (o.userData.press = pressed));
		// It starts with its own cassette in it, unless that starts in the player.
		const own = cassette(title, card);
		if (card.inPlayer) waiting = own;
		else {
			held.holds = own;
			own.traverse((o) => (o.userData.press = pressed));
			slot.add(own);
		}

		const works: Works = {
			start: () => {},
			stop: () => {},
			tick: () => false,
			dim: () => {},
			lifted: (share) => {
				// Sent for by the eject key, it takes the cassette once it is up. Put down again
				// before it got there, it is not wanted any more.
				if (fetching === held && share < held.lifted) fetching = undefined;
				held.lifted = share;
				if (share < 1 && finished === held) finished = undefined;
				if (fetching === held && share >= 0.99) press(held);
			},
			busy,
			done: () => {
				if (finished !== held) return false;
				finished = undefined;
				return true;
			}
		};
		g.userData.works = works;
		return g;
	};
}

// Their cards: Sigil Bleed's A Perelithian Liaison, on a green cassette, which lies on top, and
// Kiki's Yule Swoon, on a pink one, under it. The stickers on the cassettes are as they were. The
// green one starts in the player.
const CARDS: Card[] = [
	{
		ground: '#232326',
		ink: '#e6e1d4',
		block: '#d9a400',
		shell: '#2e8f4a',
		cover: sigilCover,
		spine: sigilSpine,
		name: 'Sigil Bleed - A Perelithian Liaison',
		card: { ground: '#000000', ink: '#3fd13f', inside: '#0b0b0b' },
		inPlayer: true,
		tracks: [
			{ title: 'The Approach of the Stagean Adept', audio: sigil1 },
			{ title: 'The Snake of Cups', audio: sigil2 },
			{ title: 'Tentacles of Florescent Beige', audio: sigil3 },
			{ title: 'A Hole in Discourse Space', audio: sigil4 },
			{ title: 'YlSib of the Host City', audio: sigil5 },
			{
				title: 'A holy place was necessary for the thoughts he wished to think on this bleak day',
				audio: sigil6
			}
		]
	},
	{
		ground: '#e6e1d4',
		ink: '#1b1b1d',
		block: '#77767a',
		shell: '#f09cc2',
		cover: yuleCover,
		behind: yuleSpine,
		name: 'Yule Swoon',
		card: { ground: '#f7c4da', ink: '#0d5a31', inside: '#f7d6e4', face: SWASHED },
		feed: 'https://yuleswoon.com/podcast.xml'
	}
];
// They lie at the front of the shelf, spines to the front, with the trophy standing behind
// them (see trophy.ts): each is a little askew, and neither is square to the other. They are as
// far to the left as the skull's jaw lets them go, which leaves the right-hand end of the
// trophy's base, and of the plate on it, showing round the end of them.
const STACK = { x: 0.21, back: 0.179 };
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
	// How far up the stack it is: the first is on top.
	const level = CARDS.length - 1 - i;
	return {
		id,
		shelf: 2,
		x: STACK.x + ASKEW[level].x,
		back: STACK.back + ASKEW[level].back,
		yaw: ASKEW[level].yaw,
		up: level * CASE.thick,
		// All there is of it to press is its spine, which is no taller than the case is thick.
		small: true,
		// Its cover to the viewer and the right way up, tipped back and turned a little.
		held: { pitch: 1.2, yaw: -Math.PI / 2 + 0.25 },
		build: tape(i, title, card)
	};
});
