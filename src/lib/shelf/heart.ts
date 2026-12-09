// A heart drawn on the pinboard's cork in the red marker (see hand.ts), with M+K in it, low on the
// board's right, where the fliers pinned over it may hide some of it. It is drawn on a sheet of its
// own laid on the cork, under the fliers.

import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { handLength, marker } from './hand.ts';

/**
 * Where it is: its middle, this far right of the board's left edge and down from its top; how
 * high it is, from the tops of its lobes to its point; how far it leans, clockwise; and how wide
 * the pen's line is. All but the lean are in the room's units.
 */
const HEART = { x: 1.48, y: 0.92, high: 0.165, tilt: -0.2716, pen: 0.009 };

const PX = 512; // across the sheet's picture
const SPAN = 1.4; // the sheet is this much wider and higher than the heart is high, to hold it

/** The heart, on the face of a board whose upper-left corner is at (left, top), its face at `face`. */
export function boardHeart(left: number, top: number, face: number) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = PX;
	// In the picture's pixels: the heart in its middle, and the word in the heart, a little above
	// its middle, since the heart is wider there and narrows to its point below.
	const high = PX / SPAN;
	const word = high * 0.26;
	const long = handLength('M+K') * word;
	marker(canvas.getContext('2d')!, (HEART.pen / HEART.high) * high, [
		{
			heart: { at: [PX / 2, PX / 2], high, tilt: 0 },
			word: { text: 'M+K', at: [PX / 2 - long / 2, PX / 2 - high * 0.06 + word / 2], high: word, tilt: -0.04 }
		}
	]);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	map.anisotropy = 4;
	// The ink has a little sheen to it, and lies so close on the cork that it is drawn after it.
	const material = new MeshStandardMaterial({
		map,
		transparent: true,
		depthWrite: false,
		roughness: 0.6,
		polygonOffset: true,
		polygonOffsetFactor: -1,
		polygonOffsetUnits: -1
	});
	const mesh = new Mesh(new PlaneGeometry(1, 1), material);
	mesh.scale.setScalar(HEART.high * SPAN);
	mesh.rotation.z = -HEART.tilt;
	mesh.position.set(left + HEART.x, top - HEART.y, face + 0.0005);
	return mesh;
}
