// The red marker that things on the shelf are written on with: the hand it writes in, and what it
// has drawn on the clipping's photograph. Nothing here needs a browser, so that
// scripts/print-photo.js can draw the same marks when it makes that photograph.

// What whoever kept the clipping has drawn on its photograph in red marker: a ring round one of
// the people in it, an arrow to it and one to another of them, and by each a word for who that is. All of it is in the
// photograph's own pixels, so it stays on them however the picture is cropped.

export type Point = [number, number];
export type Mark = {
	// `under` is how many of the word's letters are underlined, from the first, and `hard` has the
	// line gone over again and again, as if the pen were jabbed at it. `shake` is how much less
	// steady the hand is than it usually is: 1, or more.
	word: { text: string; at: Point; high: number; tilt: number; under?: number; hard?: boolean; shake?: number };
	ring?: { at: Point; rx: number; ry: number };
	// `bow` is how far the arrow's line stands off straight, as a share of its length, and to
	// which side.
	arrow?: { from: Point; to: Point; bow: number };
	// A heart round the word, its middle `at`, `high` from the tops of its lobes to its point, and
	// leaning by `tilt`.
	heart?: { at: Point; high: number; tilt: number };
};
export const MARKS: Mark[] = [
	// Crouched low in the middle of the dig, half behind the one bending over. The word is up on
	// the pale sand, underlined, with an arrow down to the ring.
	{
		ring: { at: [425, 510], rx: 78, ry: 88 },
		arrow: { from: [448, 358], to: [444, 410], bow: -0.16 },
		word: { text: 'ME!', at: [362, 298], high: 60, tilt: -0.04, under: 2 }
	},
	// Standing at the right in a straw hat. The word is on the bare slope beside her, written
	// uphill, and the arrow starts under its second k.
	{
		arrow: { from: [963, 230], to: [1058, 298], bow: 0.16 },
		word: { text: 'Kiki', at: [876, 242], high: 60, tilt: -0.35 }
	}
];

// A point the pen goes through. The pen goes round through each point of a stroke, unless the
// point is marked SHARP, where it turns on the spot.
const SHARP = 1;
type Through = [number, number] | [number, number, typeof SHARP];

// The letters those words are written in, each as the strokes of a pen: in a square as high as a
// capital, from its top (0) to the line it stands on (1), and `w` of that wide.
const HAND: Record<string, { w: number; strokes: Through[][] }> = {
	M: {
		w: 0.9,
		strokes: [
			[
				[0.02, 1],
				[0.1, 0, SHARP],
				[0.45, 0.7, SHARP],
				[0.82, 0, SHARP],
				[0.9, 1]
			]
		]
	},
	E: {
		w: 0.6,
		strokes: [
			[
				[0.58, 0.02],
				[0.04, 0, SHARP],
				[0, 1, SHARP],
				[0.6, 0.98]
			],
			[
				[0.03, 0.5],
				[0.46, 0.48]
			]
		]
	},
	// Not a line over a dot but a thin triangle on its point, gone over once down the middle so
	// that it is filled in, over a dot.
	'!': {
		w: 0.28,
		strokes: [
			[
				[0, -0.08],
				[0.28, -0.06, SHARP],
				[0.13, 0.7, SHARP],
				[0.01, -0.06]
			],
			[
				[0.13, 0.02],
				[0.14, 0.4]
			],
			[
				[0.12, 0.97],
				[0.14, 1.0]
			]
		]
	},
	K: {
		w: 0.62,
		strokes: [
			[
				[0.04, 0],
				[0, 1]
			],
			[
				[0.58, 0.02],
				[0.05, 0.6, SHARP],
				[0.62, 1]
			]
		]
	},
	i: {
		w: 0.1,
		strokes: [
			[
				[0.06, 0.46],
				[0.03, 1]
			],
			[
				[0.07, 0.2],
				[0.08, 0.23]
			]
		]
	},
	k: {
		w: 0.44,
		strokes: [
			[
				[0.04, 0.02],
				[0, 1]
			],
			[
				[0.4, 0.44],
				[0.04, 0.74, SHARP],
				[0.44, 1]
			]
		]
	},
	// The rest of the small letters that the trophy's photograph is written on with (see trophy.ts).
	y: {
		w: 0.4,
		strokes: [
			[
				[0.02, 0.46],
				[0.2, 0.98]
			],
			[
				[0.4, 0.46],
				[0.2, 0.98],
				[0.06, 1.42]
			]
		]
	},
	f: {
		w: 0.36,
		strokes: [
			[
				[0.36, 0.08],
				[0.24, 0],
				[0.14, 0.1],
				[0.12, 1]
			],
			[
				[0, 0.48],
				[0.32, 0.46]
			]
		]
	},
	r: {
		w: 0.32,
		strokes: [
			[
				[0.04, 0.46],
				[0.03, 1]
			],
			[
				[0.04, 0.62],
				[0.16, 0.48],
				[0.32, 0.5]
			]
		]
	},
	s: {
		w: 0.34,
		strokes: [
			[
				[0.32, 0.5],
				[0.18, 0.45],
				[0.04, 0.55],
				[0.1, 0.7],
				[0.28, 0.78],
				[0.32, 0.9],
				[0.18, 1],
				[0, 0.94]
			]
		]
	},
	t: {
		w: 0.34,
		strokes: [
			[
				[0.14, 0.12],
				[0.13, 0.9],
				[0.2, 1],
				[0.32, 0.96]
			],
			[
				[0, 0.46],
				[0.32, 0.44]
			]
		]
	},
	g: {
		w: 0.42,
		strokes: [
			[
				[0.38, 0.52],
				[0.2, 0.46],
				[0.04, 0.6],
				[0.04, 0.86],
				[0.18, 0.98],
				[0.36, 0.88],
				[0.38, 0.48, SHARP],
				[0.38, 1.3],
				[0.22, 1.44],
				[0.04, 1.36]
			]
		]
	},
	a: {
		w: 0.42,
		strokes: [
			[
				[0.36, 0.54],
				[0.2, 0.46],
				[0.04, 0.6],
				[0.03, 0.86],
				[0.16, 0.99],
				[0.34, 0.88],
				[0.37, 0.47, SHARP],
				[0.38, 0.92],
				[0.44, 1]
			]
		]
	},
	n: {
		w: 0.4,
		strokes: [
			[
				[0.04, 0.46],
				[0.03, 1]
			],
			[
				[0.04, 0.64],
				[0.18, 0.48],
				[0.32, 0.5],
				[0.38, 0.64],
				[0.38, 1]
			]
		]
	},
	c: {
		w: 0.36,
		strokes: [
			[
				[0.34, 0.54],
				[0.2, 0.46],
				[0.05, 0.58],
				[0.02, 0.82],
				[0.12, 0.98],
				[0.26, 1],
				[0.36, 0.92]
			]
		]
	},
	h: {
		w: 0.4,
		strokes: [
			[
				[0.05, 0.02],
				[0.03, 1]
			],
			[
				[0.04, 0.66],
				[0.18, 0.5],
				[0.32, 0.52],
				[0.37, 0.66],
				[0.38, 1]
			]
		]
	},
	e: {
		w: 0.4,
		strokes: [
			[
				[0.04, 0.74],
				[0.36, 0.7, SHARP],
				[0.34, 0.54],
				[0.2, 0.46],
				[0.06, 0.56],
				[0.02, 0.8],
				[0.12, 0.97],
				[0.28, 1],
				[0.38, 0.92]
			]
		]
	},
	u: {
		w: 0.4,
		strokes: [
			[
				[0.04, 0.46],
				[0.04, 0.86],
				[0.16, 1],
				[0.3, 0.96],
				[0.37, 0.8]
			],
			[
				[0.37, 0.46],
				[0.38, 1]
			]
		]
	},
	d: {
		w: 0.42,
		strokes: [
			[
				[0.36, 0.56],
				[0.2, 0.46],
				[0.04, 0.6],
				[0.03, 0.86],
				[0.16, 0.99],
				[0.36, 0.88]
			],
			[
				[0.39, 0.02],
				[0.38, 1]
			]
		]
	},
	o: {
		w: 0.4,
		strokes: [
			[
				[0.24, 0.46],
				[0.07, 0.55],
				[0.02, 0.8],
				[0.14, 0.99],
				[0.3, 0.97],
				[0.39, 0.76],
				[0.34, 0.52],
				[0.2, 0.47]
			]
		]
	},
	D: {
		w: 0.6,
		strokes: [
			[
				[0.05, 0.02],
				[0.03, 1]
			],
			[
				[0.02, 0.03],
				[0.3, 0],
				[0.53, 0.18],
				[0.6, 0.5],
				[0.52, 0.82],
				[0.28, 0.99],
				[0.01, 0.97]
			]
		]
	},
	O: {
		w: 0.68,
		strokes: [
			[
				[0.42, 0.01],
				[0.13, 0.12],
				[0.01, 0.5],
				[0.12, 0.88],
				[0.35, 1],
				[0.58, 0.88],
				[0.68, 0.5],
				[0.59, 0.14],
				[0.37, 0],
				[0.24, 0.05]
			]
		]
	},
	R: {
		w: 0.56,
		strokes: [
			[
				[0.05, 0.02],
				[0.03, 1]
			],
			[
				[0.03, 0.03],
				[0.33, 0],
				[0.5, 0.12],
				[0.5, 0.34],
				[0.34, 0.49],
				[0.05, 0.52, SHARP],
				[0.28, 0.55],
				[0.56, 1]
			]
		]
	},
	'?': {
		w: 0.42,
		strokes: [
			[
				[0.02, 0.24],
				[0.09, 0.07],
				[0.23, 0],
				[0.37, 0.05],
				[0.43, 0.19],
				[0.37, 0.34],
				[0.23, 0.44],
				[0.2, 0.57],
				[0.21, 0.72]
			],
			[
				[0.19, 0.96],
				[0.21, 1.0]
			]
		]
	},
	// Across, then down through it, a little below the middle of a capital, as it is written.
	'+': {
		w: 0.56,
		strokes: [
			[
				[0.02, 0.56],
				[0.56, 0.52]
			],
			[
				[0.3, 0.27],
				[0.27, 0.84]
			]
		]
	}
};
// Between one letter and the next, and between one word and the next, in capitals' heights.
const GAP = 0.24;
const SPACE = 0.45;

/** How long a line of that hand is, in capitals' heights. */
export function handLength(text: string) {
	let along = 0;
	for (const letter of text) along += letter === ' ' ? SPACE : HAND[letter] ? HAND[letter].w + GAP : 0;
	return along - GAP;
}
/**
 * The path of a pen through the points of a stroke: round through each, by a centripetal
 * Catmull-Rom curve, which keeps close to them and does not loop, except at a SHARP one, where the
 * curve on each side of it is drawn as if the stroke ended there.
 */
function penPath(points: Through[]): Point[] {
	const STEPS = 12; // between one point and the next
	const path: Point[] = [[points[0][0], points[0][1]]];
	for (let i = 0; i < points.length - 1; i++) {
		const p1 = points[i];
		const p2 = points[i + 1];
		// Past the stroke's ends, and past a sharp turn, the curve goes on straight.
		const p0 = i > 0 && !p1[2] ? points[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
		const p3 = i < points.length - 2 && !p2[2] ? points[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
		const span = (a: number[], b: number[]) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-6);
		const t1 = span(p0, p1);
		const t2 = t1 + span(p1, p2);
		const t3 = t2 + span(p2, p3);
		for (let n = 1; n <= STEPS; n++) {
			const t = t1 + ((t2 - t1) * n) / STEPS;
			const at = (k: 0 | 1) => {
				const a1 = ((t1 - t) * p0[k] + t * p1[k]) / t1;
				const a2 = ((t2 - t) * p1[k] + (t - t1) * p2[k]) / (t2 - t1);
				const a3 = ((t3 - t) * p2[k] + (t - t2) * p3[k]) / (t3 - t2);
				const b1 = ((t2 - t) * a1 + t * a2) / t2;
				const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
				return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
			};
			path.push([at(0), at(1)]);
		}
	}
	return path;
}

/**
 * The strokes of the pen that draw the MARKS, or whatever others are given, each as the points it
 * goes through, in the units the marks are set in. The hand is not steady, but it is the same hand
 * every time.
 */
export function handStrokes(marks = MARKS) {
	let seed = 29;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const strokes: Point[][] = [];
	for (const { ring, arrow, heart, word } of marks) {
		if (heart) {
			// Doodled in the same hand as the letters, in two strokes: each from the dip at the top,
			// up round a lobe in a quick bump, and down an almost straight side to the point. The
			// halves are not each other's mirror: the left lobe is the narrower, the
			// strokes cross where they start, at the dip, and at the point the second runs on past
			// the first. The whole leans a little. In a square as high as the heart, from the
			// tops of its lobes (0) to its point (1).
			const { at, high, tilt } = heart;
			const halves: Through[][] = [
				[
					[0.52, 0.28],
					[0.44, 0.1],
					[0.29, 0.01],
					[0.12, 0.04],
					[0.02, 0.2],
					[0.04, 0.42],
					[0.22, 0.7],
					[0.53, 1.0, SHARP]
				],
				[
					[0.49, 0.25],
					[0.6, 0.07],
					[0.78, -0.01],
					[0.97, 0.05],
					[1.06, 0.25],
					[1.0, 0.5],
					[0.78, 0.77],
					[0.5, 1.05]
				]
			];
			for (const half of halves) {
				strokes.push(
					penPath(
						half.map(([hx, hy, sharp]): Through => {
							const lx = (hx - 0.53 + (random() - 0.5) * 0.04 + 0.06 * (hy - 0.5)) * high;
							const ly = (hy - 0.5 + (random() - 0.5) * 0.04) * high;
							const x = at[0] + lx * Math.cos(tilt) - ly * Math.sin(tilt);
							const y = at[1] + lx * Math.sin(tilt) + ly * Math.cos(tilt);
							return sharp ? [x, y, sharp] : [x, y];
						})
					)
				);
			}
		}
		if (ring) {
			// Round a little more than once, leaning, and wider as it goes: the end of it misses
			// the start.
			const { at, rx, ry } = ring;
			const lean = -0.12;
			const line: Point[] = [];
			for (let n = 0; n <= 60; n++) {
				const u = n / 60;
				const a = -2.3 + u * 1.13 * 2 * Math.PI;
				const r = 0.95 + 0.11 * u + 0.025 * Math.sin(a * 2 + 1);
				const x = rx * r * Math.cos(a);
				const y = ry * r * Math.sin(a);
				line.push([at[0] + x * Math.cos(lean) - y * Math.sin(lean), at[1] + x * Math.sin(lean) + y * Math.cos(lean)]);
			}
			strokes.push(line);
		}
		if (arrow) {
			// A bowed line, and at the end of it two short ones back from the point.
			const { from, to, bow } = arrow;
			const mid: Point = [
				(from[0] + to[0]) / 2 - (to[1] - from[1]) * bow,
				(from[1] + to[1]) / 2 + (to[0] - from[0]) * bow
			];
			const line: Point[] = [];
			for (let n = 0; n <= 16; n++) {
				const u = n / 16;
				const along = (i: 0 | 1) => (1 - u) ** 2 * from[i] + 2 * u * (1 - u) * mid[i] + u * u * to[i];
				line.push([along(0), along(1)]);
			}
			strokes.push(line);
			const back = Math.atan2(mid[1] - to[1], mid[0] - to[0]);
			// No longer than suits the arrow.
			const head = Math.min(30, 0.42 * Math.hypot(to[0] - from[0], to[1] - from[1]));
			for (const turn of [-0.55, 0.5]) {
				const long = head * (0.9 + 0.25 * random());
				const barb: Point = [to[0] + long * Math.cos(back + turn), to[1] + long * Math.sin(back + turn)];
				strokes.push([barb, to]);
			}
		}
		// The word, from where its first letter stands: no letter quite on the line, nor quite
		// the shape of the last one like it.
		const { text, at, high, tilt } = word;
		// A shakier hand only draws on the dice where a steady one does not, so that what the
		// steady hand writes comes out the same as it always has.
		const shake = word.shake ?? 1;
		// A point of the word, given in capitals' heights from the foot of its first letter.
		const put = (x: number, y: number): Point => [
			at[0] + (x * Math.cos(tilt) - y * Math.sin(tilt)) * high,
			at[1] + (x * Math.sin(tilt) + y * Math.cos(tilt)) * high
		];
		let along = 0;
		let under = word.under ?? 0;
		for (const letter of text) {
			if (letter === ' ') along += SPACE;
			const glyph = HAND[letter];
			if (!glyph) continue;
			const drop = (random() - 0.5) * 0.08 * shake;
			// A shaky letter is a little larger or smaller than the last, and leans its own way.
			const grow = shake > 1 ? 1 + (random() - 0.5) * 0.14 * (shake - 1) : 1;
			const lean = shake > 1 ? (random() - 0.5) * 0.12 * (shake - 1) : 0;
			for (const stroke of glyph.strokes) {
				strokes.push(
					penPath(
						stroke.map(([gx, gy, sharp]): Through => {
							const [lx, ly] = [gx * grow - (1 - gy) * grow * lean, (gy - 1) * grow];
							const [x, y] = put(along + lx + (random() - 0.5) * 0.05 * shake, ly + drop + (random() - 0.5) * 0.05 * shake);
							return sharp ? [x, y, sharp] : [x, y];
						})
					)
				);
			}
			along += glyph.w + GAP;
			// Under the last of the letters that are underlined, and well clear of them, the line:
			// there, back and there again without the pen being lifted, and far enough apart to
			// tell one from the next.
			if (--under === 0 && word.hard) {
				// Hard: back and forth across it five times without the pen being lifted, none of
				// it straight or level: each pass bows and wavers, and drops by its own amount, and
				// no two are the same length: one turns back halfway, another runs well past the
				// end, and they come back to anywhere from well short of the start to past it. Then
				// it is gone over once more, a stroke of its own across the lot.
				const end = along - GAP;
				const line: Point[] = [[-0.12 + (random() - 0.5) * 0.2, 0.22]];
				let y = 0.22;
				for (let pass = 0; pass < 5; pass++) {
					const [fx, fy] = line[line.length - 1];
					const right = pass % 2 === 0;
					// How far each goes is dealt out so that no two are alike: short, long, middling.
					const far = [0.62, 1.12, 0.84, 0.48, 1.0][pass] + (random() - 0.5) * 0.12;
					const back = [-0.42, 0.28, -0.12, 0.5, -0.3][pass] + (random() - 0.5) * 0.12;
					const tx = right ? end * far + 0.1 : back * end;
					y += 0.17 + random() * 0.12;
					const ty = y + (random() - 0.5) * 0.22;
					const bow = (random() - 0.5) * 0.3;
					for (let n = 1; n <= 6; n++) {
						const u = n / 6;
						line.push([
							fx + (tx - fx) * u + (random() - 0.5) * 0.06,
							fy + (ty - fy) * u + bow * Math.sin(Math.PI * u) + (random() - 0.5) * 0.06
						]);
					}
				}
				line.push([end + 0.5 + random() * 0.2, y + 0.35]);
				strokes.push(line.map(([x, y]) => put(x, y)));
				strokes.push(
					[
						[-0.2, 0.25 + random() * 0.15],
						[end * 0.5, 0.55 + (random() - 0.5) * 0.2],
						[end + 0.3, 0.75 + random() * 0.2]
					].map(([x, y]) => put(x, y))
				);
			} else if (under === 0) {
				const end = along - GAP;
				strokes.push(
					[
						[-0.05, 0.36],
						[end + 0.05, 0.3],
						[0, 0.72],
						[end - 0.02, 0.66]
					].map(([x, y]) => put(x + (random() - 0.5) * 0.05, y + (random() - 0.5) * 0.03))
				);
			}
		}
	}
	return strokes;
}

// Marker ink is not opaque: what is under it shows through, and it is darker where it crosses
// itself, each stroke being laid on what the ones before it left.
export const MARKER = { color: '#c4161c', alpha: 0.92 };

/** Draw those strokes with a pen `pen` wide, in the units that are set. */
export function marker(c: CanvasRenderingContext2D, pen: number, marks: Mark[]) {
	c.save();
	c.globalCompositeOperation = 'multiply';
	c.strokeStyle = MARKER.color;
	c.globalAlpha = MARKER.alpha;
	c.lineWidth = pen;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	for (const line of handStrokes(marks)) {
		c.beginPath();
		for (const [x, y] of line) c.lineTo(x, y);
		c.stroke();
	}
	c.restore();
}
