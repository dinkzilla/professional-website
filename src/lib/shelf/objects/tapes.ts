// The two cassettes in their cases, one lying on the other, on the shelf in front of the trophy
// (see trophy.ts), and how a cassette goes from a case to the player in the rack below (see
// cassette.ts) and back.
//
// A cassette is not part of its case: it is a thing of its own, which is in one case or the other
// or in the player. Each will be a playlist. A press on a case that is held plays what is in it:
// the case opens, the cassette comes out of it and goes into the player, and the case is shut and
// put back. If the player already has a cassette in it, that one comes out first, and goes into
// the case in its place, which need not be the case it came from: so the cassettes can end up in
// each other's cases. A press on an empty case takes the cassette out of the player and puts it in
// that case.

import { BoxGeometry, Group, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { catalogue } from '../catalogue.ts';
import { box, dark, mesh, printed } from '../parts.ts';
import type { Placement, Works } from '../types.ts';

// The tapes are made to the scale of the player in the rack below them (see cassette.ts), which
// is bigger than the room's: a cassette is 100 mm by 64, and it has to fill that player's door,
// which makes a metre this many units.
export const METRE = 2.89;
// A cassette's case as it lies on its back, which is 109 mm by 70 by 17: this long, this far from
// its spine to the edge it opens at, and this thick. It is clear, and its plastic is this thick.
// Inside is the card, which is the cover under the lid and folds round to be the spine, and the
// cassette under that.
const CASE = { long: 0.109 * METRE, short: 0.07 * METRE, thick: 0.017 * METRE, shell: 0.0015 * METRE };
/** The cassette itself: 100 mm by 63, and 12 thick. */
export const CASSETTE = { long: 0.1 * METRE, short: 0.063 * METRE, thick: 0.012 * METRE };
const CARD = 0.0005; // the card's thickness
const PX = 2400; // of a printed panel, per world unit
const clear = new MeshStandardMaterial({ color: 0xf2f6f7, roughness: 0.08, transparent: true, opacity: 0.2 });
const lettered = (px: number) => `600 ${px}px system-ui, sans-serif`;

/** A panel of the card, `w` by `h` (world units), as a material, with whatever `print` draws on it. */
function panel(w: number, h: number, print: (c: CanvasRenderingContext2D, W: number, H: number) => void) {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(w * PX);
	canvas.height = Math.round(h * PX);
	print(canvas.getContext('2d')!, canvas.width, canvas.height);
	return new MeshStandardMaterial({ map: printed(canvas), roughness: 0.75 });
}

interface Card {
	ground: string;
	ink: string;
	block: string;
}

/**
 * A cassette, lying on its back with its label up, its middle on its origin, and the edge where
 * the tape shows (which goes in first) toward +z. Its label is printed in its case's colours, with
 * its name on it, so that one in the other's case can be seen to be.
 */
function cassette(title: string, card: Card) {
	const label = panel(CASSETTE.long, CASSETTE.short, (c, W, H) => {
		// The top of the label is the far edge from the tape's.
		c.fillStyle = '#1b1b1d';
		c.fillRect(0, 0, W, H);
		// Where the heads go in, along the bottom: a step in the shell, with a hole each side.
		c.fillStyle = '#2b2b2f';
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
		// The window, with a reel each side: tape wound on a white hub.
		const gap = { x: W * 0.27, y: H * 0.27, w: W * 0.46, h: H * 0.22 };
		c.fillStyle = '#0d0d0f';
		c.fillRect(gap.x, gap.y, gap.w, gap.h);
		for (const [x, wound] of [
			[0.37, 0.13],
			[0.63, 0.07]
		]) {
			const cx = W * x;
			const cy = gap.y + gap.h / 2;
			c.fillStyle = '#3a2a1e';
			c.beginPath();
			c.arc(cx, cy, H * wound, 0, 2 * Math.PI);
			c.fill();
			c.fillStyle = '#e6e1d4';
			c.beginPath();
			c.arc(cx, cy, H * 0.045, 0, 2 * Math.PI);
			c.fill();
			c.fillStyle = '#1b1b1d';
			c.beginPath();
			c.arc(cx, cy, H * 0.02, 0, 2 * Math.PI);
			c.fill();
		}
	});
	const g = new Group();
	g.add(mesh(new BoxGeometry(CASSETTE.long, CASSETTE.thick, CASSETTE.short), [dark, dark, label, dark, dark, dark]));
	return g;
}

// --- Moving the cassettes -----------------------------------------------------------------------

/** One of the cases, as the moves need it. */
interface Case {
	/** Its lid's hinge: turned about x to open it. */
	lid: Group;
	/** Where a cassette lies in it, and where one is held up over it, on its way in or out. */
	slot: Object3D;
	above: Object3D;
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

const LID_OPEN = 1.9; // radians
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
	const { door, seat, mouth, aside } = player;
	if (held.lifted < 0.99 || !door || !seat || !mouth || !aside || !shown(door)) return false;
	const coming = held.holds;
	const going = player.holds;
	if (!coming && !going) return false;
	const plan: Step[] = [];
	const at = (time: number, go: () => void) => plan.push({ at: time, go });
	let end: number;
	at(0, swing(held.lid, LID_OPEN, 0.35));
	if (coming && !going) {
		// Out of the case and into the player.
		at(0.25, swing(door, DOOR_OPEN, 0.3));
		at(0.3, move(coming, held.above, 0.35));
		at(0.65, move(coming, mouth, 0.8));
		at(1.45, move(coming, seat, 0.3));
		at(1.45, swing(held.lid, 0, 0.3));
		at(1.75, swing(door, 0, 0.3));
		end = 2.05;
	} else if (going && !coming) {
		// Out of the player and into the case.
		at(0, swing(door, DOOR_OPEN, 0.3));
		at(0.3, move(going, mouth, 0.3));
		at(0.6, move(going, held.above, 0.8));
		at(0.6, swing(door, 0, 0.3));
		at(1.4, move(going, held.slot, 0.35));
		at(1.75, swing(held.lid, 0, 0.3));
		end = 2.05;
	} else {
		// The one in the player comes out and waits; the one in the case goes in; and the one that
		// came out goes into the case.
		at(0, swing(door, DOOR_OPEN, 0.3));
		at(0.3, move(going!, mouth, 0.3));
		at(0.6, move(going!, aside, 0.45));
		at(0.6, move(coming!, held.above, 0.35));
		at(1.05, move(coming!, mouth, 0.8));
		at(1.85, move(coming!, seat, 0.3));
		at(1.85, move(going!, held.above, 0.8));
		at(2.15, swing(door, 0, 0.3));
		at(2.65, move(going!, held.slot, 0.35));
		at(3, swing(held.lid, 0, 0.3));
		end = 3.3;
	}
	at(end, () => (finished = held));
	held.holds = going;
	player.holds = coming;
	steps = plan.sort((a, b) => a.at - b.at);
	clock = 0;
	return true;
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
	// A new player is empty, whatever an earlier build of the scene left in this module: the
	// cassettes that were moving, and the one that was in the old player, are not in this scene.
	player.holds = undefined;
	steps = [];
	tweens = [];
	clock = 0;
	finished = undefined;
	player.door = door;
	player.seat = anchor(0, 0, 0);
	// Dropped in from above the open door, and pulled out the same way.
	player.mouth = anchor(0, CASSETTE.short * 1.1, 0);
	player.aside = anchor(0.16, CASSETTE.short * 1.7, 0.35);
}

/** What the player does by itself: it moves the cassettes, and the hinges of whatever they go through. */
export const deckWorks: Works = {
	start: () => {},
	// Taken off the page, whatever was moving is where it was going.
	stop: () => {
		tick(Infinity);
		clock = 0;
		finished = undefined;
	},
	tick,
	dim: () => {}
};

// --- The cases ----------------------------------------------------------------------------------

/**
 * A cassette's case, with its cassette in it, lying on its back with its spine to the front, as a
 * book would with its title the right way up: the top of its cover is to the left. There is
 * nothing to print on its card yet: a block of colour stands in for the cover's picture, with the
 * tape's name under it, and the name is on the spine. The lid is the top and the spine, and it is
 * hinged along the bottom of the spine.
 */
function tape(index: number, title: string, card: Card) {
	return () => {
		const g = new Group();
		const { long: L, short: S, thick: T, shell: E } = CASE;
		const w = L - 2 * E;
		const cover = panel(w, S - 2 * E, (c, W, H) => {
			// Drawn as it is read, upright, and turned to lie along the case.
			c.translate(0, H);
			c.rotate(-Math.PI / 2);
			const edge = H * 0.1;
			c.fillStyle = card.ground;
			c.fillRect(0, 0, H, W);
			c.fillStyle = card.block;
			c.fillRect(edge, edge, H - 2 * edge, H - 2 * edge);
			c.fillStyle = card.ink;
			c.font = lettered(H * 0.13);
			c.textBaseline = 'top';
			c.fillText(title, edge, H + edge * 0.4);
			c.fillRect(edge, W - edge - H * 0.012, H - 2 * edge, H * 0.012);
		});
		const spine = panel(w, T - 2 * E, (c, W, H) => {
			c.fillStyle = card.ground;
			c.fillRect(0, 0, W, H);
			c.fillStyle = card.ink;
			c.font = lettered(H * 0.5);
			c.textBaseline = 'middle';
			c.fillText(title, H * 0.6, H / 2);
			c.fillStyle = card.block;
			c.fillRect(W - H * 1.6, H * 0.25, H, H * 0.5);
		});
		const inside = new MeshStandardMaterial({ color: card.ground, roughness: 0.75 });

		// The clear plastic casts no shadow of its own: what is in it does.
		const plastic = (part: Object3D) => {
			part.castShadow = false;
			return part;
		};
		// The tray: the bottom, the back, and the two ends.
		g.add(plastic(box(L, E, S - E, clear, 0, 0, -E / 2)));
		g.add(plastic(box(L, T - 2 * E, E, clear, 0, E, -S / 2 + E / 2)));
		for (const side of [-1, 1]) g.add(plastic(box(E, T - 2 * E, S - 2 * E, clear, side * (L / 2 - E / 2), E, 0)));
		// The lid: the top, with the cover under it, and the spine, with the card's spine inside it.
		// Its hinge is along the bottom of the spine.
		const lid = new Group();
		lid.position.set(0, 0, S / 2);
		lid.add(plastic(box(L, E, S, clear, 0, T - E, -S / 2)));
		lid.add(mesh(new BoxGeometry(w, CARD, S - 2 * E), [inside, inside, cover, inside, inside, inside], 0, T - E - CARD / 2, -S / 2));
		lid.add(plastic(box(L, T - E, E, clear, 0, 0, -E / 2)));
		lid.add(mesh(new BoxGeometry(w, T - 2 * E, CARD), [inside, inside, inside, inside, spine, inside], 0, T / 2, -E - CARD / 2));
		g.add(lid);

		const slot = new Object3D();
		slot.position.set(0, E + CASSETTE.thick / 2 + 0.0005, 0);
		const above = new Object3D();
		above.position.set(0, slot.position.y + T + 0.04, 0);
		g.add(slot, above);

		const held: Case = { lid, slot, above, lifted: 0 };
		cases[index] = held;
		// A press on any of it, or on what is in it, is a press on the case.
		const pressed = () => press(held);
		g.traverse((o) => (o.userData.press = pressed));
		// It starts with its own cassette in it.
		held.holds = cassette(title, card);
		held.holds.traverse((o) => (o.userData.press = pressed));
		slot.add(held.holds);

		const works: Works = {
			start: () => {},
			stop: () => {},
			tick: () => false,
			dim: () => {},
			lifted: (share) => {
				held.lifted = share;
				if (share < 1 && finished === held) finished = undefined;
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

// Their cards, the lower tape's first.
const CARDS: Card[] = [
	{ ground: '#232326', ink: '#e6e1d4', block: '#d9a400' },
	{ ground: '#e6e1d4', ink: '#1b1b1d', block: '#77767a' }
];
// They lie at the front of the shelf, spines to the front, with the trophy standing behind
// them (see trophy.ts): each is a little askew, and neither is square to the other. They are as
// far along as puts them under the trophy as the rack is seen, which is from its left, so what
// stands further back looks to be further to the left than it is.
const STACK = { x: 0.31, back: 0.179 };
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
	return {
		id,
		shelf: 2,
		x: STACK.x + ASKEW[i].x,
		back: STACK.back + ASKEW[i].back,
		yaw: ASKEW[i].yaw,
		up: i * CASE.thick,
		// Its cover to the viewer and the right way up, tipped back and turned a little.
		held: { pitch: 1.2, yaw: -Math.PI / 2 + 0.25 },
		build: tape(i, title, card)
	};
});
