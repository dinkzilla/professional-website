// The booklet that the game's box used to hold: a manual for mothersheet.com, whose leaves fold
// round behind it as they are turned. The box holds a pad of character sheets now (see pad.ts).
// The booklet is kept here in case it is wanted again, and nothing imports this file, so none of
// it is built. To put it back: mothersheet.ts gives bookletPlacement(GAME_AT, IN_TRAY) in place
// of the pad's own placement, and has loadGame() call loadManual() (see manual.ts, which prints
// the pages and is as it was). What the pages say is playersManual, in the catalogue. This file
// takes nothing from mothersheet.ts, which would then be taking from it: where the box is, it is
// told.

import {
	BufferGeometry,
	CanvasTexture,
	Float32BufferAttribute,
	Group,
	MeshStandardMaterial,
	Quaternion,
	Vector3
} from 'three';
import { playersManual } from '../catalogue.ts';
import { PAGE, printManual, type Patch } from '../manual.ts';
import { mesh, smooth, printed } from '../parts.ts';
import { FLOOR } from '../rack.ts';
import type { Placement, Press, Works } from '../types.ts';

// The manual: a booklet of the proportions its pages are printed at, with this much between one
// leaf and the next. It lies in the tray, the top of its pages to the box's back end.
const MANUAL = { w: 0.44, h: (0.44 * PAGE.H) / PAGE.W, gap: 0.0012 };
// What it says, and how many leaves that takes: a cover, and one to a page.
const MANUAL_SAYS = playersManual;
const LEAVES = 1 + MANUAL_SAYS.pages.length;
// A leaf that has been turned is folded right round behind the rest, and it is not creased where
// it goes round: it stands out past the bound edge in a roll, of this radius for the cover. It
// leaves the bound edge from behind the leaves that are not turned, heading out and this far
// (radians) toward the front, so there is a groove between the page and the roll, and the roll
// comes up about level with the page before it goes round. Each leaf after the cover goes round
// outside the last, in a roll this much bigger, and all of them about the one middle, so that no
// two touch. `most` is as far past the bound edge as the roll ever stands, with every leaf that
// can be turned in it.
const ROLL = { r: 0.011, more: 0.0008, fore: Math.PI / 3, most: 0 };
ROLL.most = (ROLL.r + ROLL.more * (LEAVES - 2)) * (1 + Math.sin(ROLL.fore));
// A press this far in from the bound edge, as a share of the page's width, goes back a page as a
// press on the roll does: that margin has nothing printed in it, and a finger can miss the roll.
const GUTTER = 0.05;

/**
 * The manual that was in the game's box: a booklet, its leaves printed on the front (see
 * manual.ts) and held along their left edges. In the box it lies flat. Out of it, it stands
 * facing out of its group, its middle on the group's origin, and a press on a page turns it:
 * the leaf goes over to the left and on round behind the rest, as a magazine is folded back on
 * itself, so that there is only ever the one page to look at. The leaves that have gone round
 * show past the bound edge as a roll (see ROLL), and a press on that turns back a page.
 */
export function booklet() {
	const { w, h, gap } = MANUAL;
	const print = printManual(MANUAL_SAYS);
	const count = print.faces.length;
	// How many strips a leaf is made of: so many to the part of it that goes round in the roll,
	// which bends tightly, and so many to the rest.
	const ROUND = 14;
	const FLAT = 10;
	const ACROSS = ROUND + FLAT;
	// The pages give off a little light of their own once they are out of the box, as the clipping
	// does (see `lay`).
	const paper = { roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0 };
	// That light is less the more the paper is turned from whoever is looking at it, down to this
	// share of it edge on. It is nearly all the light there is on a page, so it is what shows the
	// roll to be round, and a leaf to be going over as it is turned. It falls off faster than
	// light falling on the paper would: by that, a roll seen from in front is all but flat.
	const EDGE_ON = 0.12;
	const sheet = (map: CanvasTexture) => {
		const material = new MeshStandardMaterial({ ...paper, map, emissiveMap: map });
		material.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace(
				'#include <emissivemap_fragment>',
				`#include <emissivemap_fragment>
	float leafFacing = min( 1.0, 1.05 * abs( dot( normal, normalize( vViewPosition ) ) ) );
	totalEmissiveRadiance *= mix( ${EDGE_ON.toFixed(3)}, 1.0, leafFacing * leafFacing );`
			);
		};
		return material;
	};
	const backs = sheet(printed(print.back));
	const lit: MeshStandardMaterial[] = [backs];

	const g = new Group();
	const body = new Group();
	g.add(body);
	// How far round each leaf is (0 where it was bound, 1 folded right round behind), the one page
	// the booklet is open at, and how far out of the box it is.
	let at = 0;
	let lifted = 0;
	/**
	 * What a press on a page does. On the arrow at its foot that points back (`back`, if it has
	 * one), or in the margin beside the roll, it goes back a page, and anywhere else on one. The
	 * cover only opens, and the last page has nothing after it.
	 */
	const turn =
		(back: Patch | undefined): Press =>
		(hit) => {
			if (lifted < 1) return false;
			const on = hit.uv;
			const arrow = on && back && on.x >= back.u[0] && on.x <= back.u[1] && on.y >= back.v[0] && on.y <= back.v[1];
			if (at > 0 && on && (arrow || on.x < GUTTER)) at--;
			else if (at < count - 1) at++;
			else return false;
			return true;
		};
	/** A press on the back of a leaf, which is what shows in the roll, and of one that is turning. */
	const unturn: Press = () => {
		if (lifted < 1) return false;
		if (at > 0) at--;
		return true;
	};
	const leaves = print.faces.map((face, n) => {
		// How much of the leaf goes round in its roll, once it is turned: half a turn of it, and as
		// much again as it starts toward the front by. And how far back its bound edge is by then:
		// behind every leaf that is not turned, and the leaves rolled outside it.
		const round = (Math.PI + ROLL.fore) * (ROLL.r + ROLL.more * n);
		const sunk = gap * count + ROLL.more * Math.cos(ROLL.fore) * (count - 2 - n);
		// How far out from the bound edge each of its points is.
		const along = Array.from({ length: ACROSS + 1 }, (_, i) =>
			i <= ROUND ? (round * i) / ROUND : round + ((w - round) * (i - ROUND)) / FLAT
		);
		// A strip of points from the bound edge out, top and bottom, and a face of the leaf made on
		// each side of it: the same triangles, wound the other way for the back.
		const positions = new Float32BufferAttribute(new Float32Array((ACROSS + 1) * 6), 3);
		const uvs: number[][] = [[], []];
		const indices: number[][] = [[], []];
		for (const out of along) {
			for (const v of [1, 0]) {
				uvs[0].push(out / w, v);
				uvs[1].push(1 - out / w, v);
			}
		}
		for (let i = 0; i < ACROSS; i++) {
			const p = i * 2;
			indices[0].push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
			indices[1].push(p, p + 2, p + 1, p + 2, p + 3, p + 1);
		}
		const sides = [0, 1].map((side) => {
			const geometry = new BufferGeometry();
			geometry.setIndex(indices[side]);
			geometry.setAttribute('position', positions);
			geometry.setAttribute('uv', new Float32BufferAttribute(uvs[side], 2));
			return geometry;
		});
		const fronts = sheet(printed(face.canvas));
		lit.push(fronts);
		const front = mesh(sides[0], fronts);
		const back = mesh(sides[1], backs);
		// Only the back of the last leaf casts a shadow: the rest are all but touching what is behind
		// them, and would shadow one another in stripes.
		front.castShadow = false;
		back.castShadow = n === count - 1;
		front.userData.links = face.links;
		front.userData.press = turn(face.back);
		back.userData.press = unturn;
		const leaf = new Group();
		leaf.add(front, back);
		leaf.position.x = -w / 2;
		body.add(leaf);
		return { leaf, positions, sides, along, round, sunk, n, q: 0 };
	});
	/**
	 * Put a leaf where it is `q` of the way round. It swings over on its bound edge, bending as it
	 * goes, its free edge trailing, until it is heading the way its roll starts out. From there its
	 * bound edge stays as it is, and sinks to behind the rest, while what is beyond the roll swings
	 * on round behind them: so the roll is wound up as it goes.
	 */
	const fold = (each: (typeof leaves)[number]) => {
		const q = smooth(0, 1, each.q);
		// Which way the leaf is heading at its bound edge, and beyond its roll.
		const far = q * Math.PI * 2;
		const starts = Math.PI - ROLL.fore;
		const near = Math.min(far, starts);
		const bend = Math.sin(Math.PI * each.q) * 0.6;
		// Laid out a strip at a time, each heading the way the leaf does at the middle of it, so
		// that the leaf is as wide however it is bent.
		let x = 0;
		let z = 0;
		each.along.forEach((out, i) => {
			if (i) {
				const from = each.along[i - 1];
				const mid = (from + out) / 2;
				const trail = bend * (mid / w) ** 1.6;
				const angle = near + (far - near) * Math.min(1, mid / each.round) - trail - Math.atan(1.6 * trail);
				x += (out - from) * Math.cos(angle);
				z += (out - from) * Math.sin(angle);
			}
			each.positions.setXYZ(i * 2, x, h / 2, z);
			each.positions.setXYZ(i * 2 + 1, x, -h / 2, z);
		});
		each.positions.needsUpdate = true;
		for (const geometry of each.sides) {
			geometry.computeVertexNormals();
			geometry.computeBoundingBox();
			geometry.computeBoundingSphere();
		}
		const down = smooth(starts / (Math.PI * 2), 1, q);
		each.leaf.position.z = -gap * each.n * (1 - down) - each.sunk * down;
	};
	/**
	 * The booklet is moved over by half of what the roll stands out by, as the cover goes round:
	 * so the whole of it, roll and all, stays in the middle of where it is held.
	 */
	const centre = () => {
		body.position.x = (ROLL.most / 2) * smooth(0, 1, leaves[0].q);
	};

	// Lying in the box it faces up, and is as far above its group's origin as it is thick.
	const lying = { turned: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), at: new Vector3(0, gap * count, 0) };
	const facing = new Quaternion();
	const RISE = 0.3;
	/**
	 * Put the booklet where it is `e` of the way from the box to being read. That is how far the
	 * scene has brought it, which starts slowly; in the time that takes, it comes straight up out
	 * of the tray, as it lay. Then it turns to face out, coming down to its group's origin, which is
	 * what the scene brings in front of the camera.
	 */
	const lay = (e: number) => {
		// How far through the time it takes, which is what the scene eases to get `e`.
		const t = e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2;
		const up = smooth(0, 0.4, t);
		const round = smooth(0.26, 0.92, t);
		body.quaternion.slerpQuaternions(lying.turned, facing, round);
		body.position.copy(lying.at).multiplyScalar(1 - round);
		body.position.y += RISE * up * (1 - round);
		centre();
		for (const material of lit) material.emissiveIntensity = 0.8 * round;
	};
	for (const each of leaves) fold(each);
	lay(0);

	const TURN_S = 0.75;
	const works: Works = {
		start: () => {},
		stop: () => {},
		dim: () => {},
		lifted: (share) => {
			// On its way back to the box, it is shut.
			if (share < lifted) at = 0;
			if (share !== lifted) lay(share);
			lifted = share;
		},
		tick: (dt) => {
			let moving = false;
			for (const each of leaves) {
				const goal = each.n < at ? 1 : 0;
				if (each.q === goal) continue;
				// Shut in a hurry, if it is on its way back.
				const step = dt / (lifted < 1 ? TURN_S * 0.4 : TURN_S);
				each.q = goal > each.q ? Math.min(1, each.q + step) : Math.max(0, each.q - step);
				fold(each);
				moving = true;
			}
			if (moving) centre();
			return moving;
		}
	};
	g.userData.works = works;
	return g;
}

/**
 * Where the booklet was kept, and how it was held: what rode in the box in place of the pad. The
 * box is `at` this place on the floor, and what lies in its tray is this far `up` off the floor
 * (GAME_AT and IN_TRAY, in mothersheet.ts).
 */
export const bookletPlacement = (at: { x: number; back: number; yaw: number }, up: number): Placement => ({
	// In the box, as the box lies: it comes out once the lid is off.
	id: 'manual',
	shelf: FLOOR,
	...at,
	up,
	rides: 'mothersheet',
	// Held, there is room left beside the page for the roll its turned leaves make.
	page: { w: MANUAL.w + ROLL.most, h: MANUAL.h },
	takes: 1,
	build: booklet
});
