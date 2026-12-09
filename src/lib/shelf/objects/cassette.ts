// The cassette player in the rack, and the cable from it to the amp.

import {
	CatmullRomCurve3,
	ExtrudeGeometry,
	Group,
	MeshStandardMaterial,
	Path,
	Shape,
	TubeGeometry,
	Vector2,
	Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
	dark,
	silver,
	white,
	plugGreen,
	rubberGreen,
	unlit,
	mesh,
	box,
	round,
	plugged,
	PANEL,
	PANEL_HEIGHT,
	panel
} from '../parts.ts';
import { RACK_DEPTH, BOARD, STANDOFF, LEGS, AMP_JACK } from '../rack.ts';
import type { Placement, Works } from '../types.ts';
import { backlights, pressed, readout, shownOn, type Key } from './playback.ts';
import { CASSETTE, HUB, HUB_HOLE, deckWorks, eject as ejectTape, takesTapes } from './tapes.ts';

// The player's face is black. A key's cap is the amber of the room's other accents: plastic with
// more of a shine than the face's paint, so that the light catches its rounded edges, and its sign
// is dark on it. The frame it stands in is blacker than the face.
const face = new MeshStandardMaterial({ color: 0x17171a, roughness: 0.55 });
const keycap = new MeshStandardMaterial({ color: 0xd9a400, roughness: 0.32 });
const surround = new MeshStandardMaterial({ color: 0x060607, roughness: 0.7 });
// The door is the keys' colour, near enough, but it is hard plastic where they are rubbery: a
// shade lighter, and polished.
const doorPlastic = new MeshStandardMaterial({ color: 0xe6b61c, roughness: 0.18 });
// What the works behind the door are mounted on, and the rubber of the roller among them.
const chassis = new MeshStandardMaterial({ color: 0x62636a, roughness: 0.55 });
const rubber = new MeshStandardMaterial({ color: 0x19191b, roughness: 0.95 });
// The head that plays: metal, but darker than the plate it is on, so that it does not catch the eye.
const headMetal = new MeshStandardMaterial({ color: 0x3a3b40, roughness: 0.45 });

// The door's window.
const glass = new MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.05, transparent: true, opacity: 0.12 });

function cassettePlayer() {
	const h = PANEL_HEIGHT;
	// Laid out for a panel 1.2 wide, and scaled across to this one.
	const k = PANEL / 1.2;
	// The cassette door, in a hole in the panel with a well behind it. It is hinged along its
	// bottom edge and tips out to take a cassette, which stands in it, behind its window (see
	// tapes.ts for how the cassettes are moved).
	const DOOR = { x: -0.3 * k, y: 0.045, w: 0.34 * k, h: 0.21 };
	const g = panel(h, 0.5, face, { ...DOOR, deep: 0.06 });
	const door = new Group();
	door.position.set(DOOR.x, DOOR.y, 0);
	g.add(door);
	const FIT = 0.003; // clear of the hole all round, but at the hinge
	const THICK = 0.008;
	const WINDOW = { w: 0.29, h: 0.11, y: 0.066 };
	const outline = new Shape()
		.moveTo(-DOOR.w / 2 + FIT, 0)
		.lineTo(DOOR.w / 2 - FIT, 0)
		.lineTo(DOOR.w / 2 - FIT, DOOR.h - FIT)
		.lineTo(-DOOR.w / 2 + FIT, DOOR.h - FIT)
		.closePath();
	outline.holes.push(
		new Path()
			.moveTo(-WINDOW.w / 2, WINDOW.y)
			.lineTo(-WINDOW.w / 2, WINDOW.y + WINDOW.h)
			.lineTo(WINDOW.w / 2, WINDOW.y + WINDOW.h)
			.lineTo(WINDOW.w / 2, WINDOW.y)
			.closePath()
	);
	door.add(mesh(new ExtrudeGeometry(outline, { depth: THICK, bevelEnabled: false }), doorPlastic, 0, 0, -THICK));
	const pane = box(WINDOW.w, WINDOW.h, 0.002, glass, 0, WINDOW.y, -THICK / 2);
	pane.castShadow = false;
	door.add(pane);
	const SEAT = -THICK - CASSETTE.thick / 2 - 0.002;
	takesTapes(door, new Vector3(0, DOOR.h / 2, SEAT));
	// The works, on the back of the well, which show through the window when the player is empty:
	// a plate, the two spindles that turn a cassette's reels, and under them the heads, the capstan
	// with its rubber roller, and a guide pin at each end. They are fixed to the player, not to the
	// door. The spindles reach into a cassette that is in, as they would, and nothing else comes as
	// far forward as the back of one.
	const works = new Group();
	works.position.set(DOOR.x, DOOR.y, -0.012 - 0.06);
	g.add(works);
	const room = SEAT - CASSETTE.thick / 2 - works.position.z - 0.002; // in front of the plate, behind a cassette
	const PLATE = 0.003;
	works.add(box(DOOR.w - 0.02, DOOR.h - 0.02, PLATE, chassis, 0, 0.01, PLATE / 2));
	const SPINDLE = { r: 0.72 * HUB_HOLE * CASSETTE.short, y: DOOR.h / 2 - HUB.z, long: room + 0.4 * CASSETTE.thick };
	for (const side of [-1, 1]) {
		const spindle = new Group();
		spindle.position.set(side * HUB.x, SPINDLE.y, PLATE);
		spindle.add(round(SPINDLE.r * 2.6, 0.005, silver, 0, 0, 0));
		spindle.add(round(SPINDLE.r, SPINDLE.long, white, 0, 0, 0));
		// Its three fins, which catch the teeth of a reel's hub. Neither stopped the same way round.
		for (let i = 0; i < 3; i++) {
			const fin = new Group();
			fin.rotation.z = (i / 3) * 2 * Math.PI + side * 0.4;
			fin.add(box(SPINDLE.r * 0.45, SPINDLE.r * 0.7, SPINDLE.long * 0.6, white, 0, SPINDLE.r * 0.8, SPINDLE.long * 0.7));
			spindle.add(fin);
		}
		works.add(spindle);
		works.add(round(0.005, room, silver, side * 0.118, WINDOW.y + 0.012, PLATE));
	}
	// The head that plays, in the middle, with the dark line of its gap down it, and the smaller one
	// that erases, to its left.
	// Neither stands as far out from the plate as the spindles and pins do.
	const HEAD = room * 0.45;
	const ERASE = room * 0.35;
	works.add(box(0.05, 0.034, HEAD, headMetal, 0, WINDOW.y - 0.004, PLATE + HEAD / 2));
	works.add(box(0.004, 0.022, 0.001, dark, 0, WINDOW.y + 0.002, PLATE + HEAD));
	works.add(box(0.026, 0.024, ERASE, dark, -0.06, WINDOW.y - 0.004, PLATE + ERASE / 2));
	works.add(round(0.0035, room, silver, 0.052, WINDOW.y + 0.02, PLATE));
	works.add(round(0.015, room * 0.9, rubber, 0.074, WINDOW.y + 0.012, PLATE));
	// To the right of the door, two rows of the same height, which together are as tall as the
	// door and level with it. Below, the four keys (eject, back, play-or-pause and next) and then
	// the output socket. Above, one display, which runs from over the first key to over the
	// socket. Everything is the same distance from its neighbours, across and up, and the
	// socket's far edge is as far from its end of the panel as the door is from the other. Each
	// key has its sign standing out of its face. The keys work where they are, and go in when they
	// are pressed: the transport keys as playback.ts has it, and the eject key puts the cassette
	// back in a case (see tapes.ts). The display shows what is playing.
	const GAP = 0.03;
	const ROW = { h: 0.09, low: DOOR.y, high: DOOR.y + 0.09 + GAP };
	const SOCKET = { r: 0.034, x: 0.47 * k - 0.034 };
	const from = -0.13 * k + 0.05; // the left edge of the keys: a little clear of the door
	const KEY = { w: (SOCKET.x - SOCKET.r - from - 4 * GAP) / 4, h: ROW.h, d: 0.024 };
	const s = 0.016; // half the height of a sign
	const bar = (x: number) => [
		[x - 0.2 * s, -s],
		[x + 0.2 * s, -s],
		[x + 0.2 * s, s],
		[x - 0.2 * s, s]
	];
	const arrow = (x: number) => [
		[x - 0.75 * s, -s],
		[x + 0.75 * s, 0],
		[x - 0.75 * s, s]
	];
	const next = [arrow(-0.3 * s), bar(0.8 * s)];
	const signs = [
		next.map((part) => part.map(([x, y]) => [-x, y])), // back: next, the other way round
		[arrow(-0.675 * s), bar(0.525 * s), bar(1.225 * s)], // play and pause, side by side
		next
	];
	const eject = [
		[
			[-s, -s],
			[s, -s],
			[s, -0.55 * s],
			[-s, -0.55 * s]
		],
		[
			[-s, -0.2 * s],
			[s, -0.2 * s],
			[0, s]
		]
	];
	// Each key is a cap with rounded edges, standing out of a frame on the panel that is a little
	// bigger than it is. Pressed, it goes in until it is nearly level with the frame, stays there
	// for a moment, and comes back out more slowly: `since` is how long ago it was pressed.
	const CAP = { inset: 0.006, proud: KEY.d, round: 0.009, frame: 0.004, travel: 0.017 };
	const PRESS = { in: 0.05, held: 0.12, out: 0.22 };
	const sprung: { cap: Group; since: number }[] = [];
	// The play and eject keys' signs are clear, with a light behind each (see playback.ts): `lit`.
	const key = (sign: number[][][], x: number, y: number, does: () => void, lit = dark) => {
		const well = box(KEY.w, KEY.h, CAP.frame, surround, x, y, CAP.frame / 2);
		g.add(well);
		const cap = new Group();
		// The cap goes back into the panel as far as it travels, so that there is always more of it.
		const deep = CAP.proud + CAP.travel;
		const body = new RoundedBoxGeometry(KEY.w - 2 * CAP.inset, KEY.h - 2 * CAP.inset, deep, 4, CAP.round);
		cap.add(mesh(body, keycap, x, y + KEY.h / 2, CAP.proud - deep / 2));
		for (const part of sign) {
			const outline = new Shape(part.map(([px, py]) => new Vector2(px, py)));
			const raised = mesh(new ExtrudeGeometry(outline, { depth: 0.002, bevelEnabled: false }), lit, x, y + KEY.h / 2, CAP.proud);
			raised.castShadow = false;
			cap.add(raised);
		}
		g.add(cap);
		const spring = { cap, since: Infinity };
		sprung.push(spring);
		const tap = () => {
			spring.since = 0;
			does();
		};
		for (const part of [well, ...cap.children]) part.userData.control = { tap, small: true };
	};
	const column = (i: number) => from + KEY.w / 2 + i * (KEY.w + GAP);
	const does: Key[] = ['back', 'play', 'next'];
	const lamps = backlights(dark);
	key(eject, column(0), ROW.low, ejectTape, lamps.eject);
	signs.forEach((sign, i) => key(sign, column(i + 1), ROW.low, () => pressed(does[i]), does[i] === 'play' ? lamps.play : undefined));
	g.userData.works = {
		...deckWorks,
		screen: true,
		tick(dt) {
			const moving = deckWorks.tick(dt);
			let springing = false;
			for (const spring of sprung) {
				const t = spring.since;
				const back = Math.min(1, Math.max(0, (t - PRESS.in - PRESS.held) / PRESS.out));
				const pushed = t < PRESS.in ? t / PRESS.in : 1 - back * back * (3 - 2 * back);
				spring.cap.position.z = -CAP.travel * pushed;
				if (t >= PRESS.in + PRESS.held + PRESS.out) continue;
				// A frame that was a long time coming does not skip the press.
				spring.since += Math.min(dt, 0.04);
				springing = true;
			}
			return moving || springing;
		}
	} satisfies Works;
	const left = from; // the display's edges
	const right = SOCKET.x + SOCKET.r;
	const rim = 0.015; // of dark round its glass
	g.add(box(right - left, ROW.h, 0.006, dark, (left + right) / 2, ROW.high, 0));
	const DISPLAY = { w: right - left - 2 * rim, h: ROW.h - 2 * rim };
	const lit = readout(DISPLAY.w, DISPLAY.h);
	const display = box(DISPLAY.w, DISPLAY.h, 0.002, [unlit, unlit, unlit, unlit, lit, unlit], (left + right) / 2, ROW.high + rim, 0.006);
	display.castShadow = false;
	shownOn(display);
	g.add(display);

	// The output socket at the far end of the panel from the door, level with the keys, and the
	// cable from the amp plugged into it. The cable drops from the amp's input to the floor, lies
	// in a loose curve along the front of the rack and round its foot, and comes up to the socket.
	// The amp's place is given from the floor and the wall.
	const floor = -(BOARD + LEGS);
	const wall = -(RACK_DEPTH + 0.008 + STANDOFF);
	const socket = new Vector3(SOCKET.x, ROW.low + ROW.h / 2, 0);
	// The amp's jack stands 0.018 proud of its front (see room.ts), and the plug starts at its face.
	const amp = new Vector3(AMP_JACK.x, floor + AMP_JACK.y, wall + AMP_JACK.z + 0.018);
	const lying = floor + 0.015;
	g.add(round(SOCKET.r, 0.004, dark, socket.x, socket.y, 0));
	const PLUG = 0.085; // how far a plug stands out of its socket
	g.add(plugged(0.027, PLUG, 0.012, 0.035, plugGreen, socket.x, socket.y, 0));
	g.add(plugged(0.027, PLUG, 0.012, 0.035, plugGreen, amp.x, amp.y, amp.z));
	const path = new CatmullRomCurve3([
		new Vector3(socket.x, socket.y, PLUG),
		new Vector3(socket.x, socket.y - 0.035, 0.175),
		new Vector3(socket.x - 0.01, socket.y - 0.12, 0.225),
		new Vector3(socket.x - 0.03, lying + 0.04, 0.25),
		new Vector3(socket.x - 0.1, lying, 0.31),
		new Vector3(0.1, lying, 0.4),
		new Vector3(-0.3, lying, 0.34),
		new Vector3(-0.6, lying, 0.42),
		new Vector3(amp.x + 0.08, lying, 0.36),
		new Vector3(amp.x + 0.01, lying, 0.16),
		new Vector3(amp.x + 0.13, lying, 0.04),
		new Vector3(amp.x + 0.05, lying + 0.06, amp.z + 0.2),
		new Vector3(amp.x + 0.01, floor + 0.4, amp.z + 0.17),
		new Vector3(amp.x, amp.y - 0.08, amp.z + 0.17),
		new Vector3(amp.x, amp.y, amp.z + PLUG)
	]);
	// The cable is plain rubber, a deeper green than its plugs, and as thick as the braided ones.
	g.add(mesh(new TubeGeometry(path, 160, 0.014, 12), rubberGreen));
	return g;
}

export const cassettePlacement: Placement = { id: 'cassette-deck', shelf: 3, x: 0, flush: PANEL_HEIGHT, fixed: true, build: cassettePlayer };
