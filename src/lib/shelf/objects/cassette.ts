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
import {
	light,
	dark,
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
import { pressed, readout, shownOn, type Key } from './playback.ts';
import { CASSETTE, deckWorks, eject as ejectTape, takesTapes } from './tapes.ts';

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
	const g = panel(h, 0.5, light, { ...DOOR, deep: 0.06 });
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
	door.add(mesh(new ExtrudeGeometry(outline, { depth: THICK, bevelEnabled: false }), dark, 0, 0, -THICK));
	const pane = box(WINDOW.w, WINDOW.h, 0.002, glass, 0, WINDOW.y, -THICK / 2);
	pane.castShadow = false;
	door.add(pane);
	takesTapes(door, new Vector3(0, DOOR.h / 2, -THICK - CASSETTE.thick / 2 - 0.002));
	// To the right of the door, two rows of the same height, which together are as tall as the
	// door and level with it. Below, the four transport keys (back, play, pause and next) and
	// then the output socket. Above, the eject key over the back key, and beside it one display,
	// which runs on to the right until it is over the socket. Everything is the same distance
	// from its neighbours, across and up, and the socket's far edge is as far from its end of the
	// panel as the door is from the other. Each key has its sign standing out of its face. The
	// keys work where they are, and go in when they are pressed: the transport keys as playback.ts
	// has it, and the eject key puts the cassette back in a case (see tapes.ts). The display shows
	// what is playing.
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
		[arrow(0)],
		[bar(-0.5 * s), bar(0.5 * s)],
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
	// The keys that are in, or on their way out again: 1 is right in.
	const sprung: { cap: Group; pushed: number }[] = [];
	const key = (sign: number[][][], x: number, y: number, does: () => void) => {
		const cap = new Group();
		cap.add(box(KEY.w, KEY.h, KEY.d, dark, x, y, 0));
		for (const part of sign) {
			const outline = new Shape(part.map(([px, py]) => new Vector2(px, py)));
			const raised = mesh(new ExtrudeGeometry(outline, { depth: 0.002, bevelEnabled: false }), light, x, y + KEY.h / 2, KEY.d);
			raised.castShadow = false;
			cap.add(raised);
		}
		g.add(cap);
		const spring = { cap, pushed: 0 };
		sprung.push(spring);
		const tap = () => {
			spring.pushed = 1;
			does();
		};
		cap.traverse((part) => (part.userData.control = { tap }));
	};
	const column = (i: number) => from + KEY.w / 2 + i * (KEY.w + GAP);
	const does: Key[] = ['back', 'play', 'pause', 'next'];
	signs.forEach((sign, i) => key(sign, column(i), ROW.low, () => pressed(does[i])));
	key(eject, column(0), ROW.high, ejectTape);
	g.userData.works = {
		...deckWorks,
		tick(dt) {
			const moving = deckWorks.tick(dt);
			let springing = false;
			for (const spring of sprung) {
				spring.cap.position.z = -0.01 * spring.pushed;
				// Most of the way back out in this many seconds.
				spring.pushed = spring.pushed < 0.004 ? 0 : spring.pushed * Math.exp(-dt / 0.08);
				if (spring.pushed) springing = true;
			}
			return moving || springing;
		}
	} satisfies Works;
	const left = column(1) - KEY.w / 2; // the display's edges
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

export const cassettePlacement: Placement = { id: 'cassette', shelf: 3, x: 0, flush: PANEL_HEIGHT, fixed: true, build: cassettePlayer };
