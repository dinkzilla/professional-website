// The red marker that everything on the shelf is written on with (see hand.ts), as it lies on top
// of the amp (see room.ts): a Fine Point Sharpie, capped. Its shape is a measured model of a real
// one (see model-originals/sharpie); here it is coloured, its name is printed on its barrel, and it
// is laid down.

import {
	CanvasTexture,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshStandardMaterial,
	SRGBColorSpace,
	type BufferGeometry
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import markerMesh from '#lib/assets/models/sharpie.glb?url';
import { MARKER } from '../hand.ts';

// The model, once fetched. It is in millimetres, its length along +z from its back end at 0, with
// the cap from CAP_FROM on and its clip toward +x.
let model: { cap: BufferGeometry; barrel: BufferGeometry } | undefined;
const LENGTH = 136.83;
const CAP_FROM = 85.97;
const RADIUS = { cap: 6.43, barrel: 6.12 };

/** It is made bigger than a real one, to suit the room and be seen: a metre is this many units. */
const UNITS = 3;
/** Its length in the room. */
export const MARKER_LENGTH = LENGTH * 0.001 * UNITS;

/** Fetch the model. If it cannot be had, there is no marker. */
export async function loadSharpie() {
	try {
		const gltf = await new GLTFLoader().loadAsync(markerMesh);
		const part = (name: string) => (gltf.scene.getObjectByName(name) as Mesh | undefined)?.geometry;
		const cap = part('cap');
		const barrel = part('barrel');
		if (cap && barrel) model = { cap, barrel };
	} catch {
		// done without
	}
}

/**
 * The marker, lying along x with its cap to -x and its lowest points on y = 0, its middle at the
 * origin, its clip and its name turned up and toward the viewer. Its red is the red it writes, as a
 * marker's cap is. Undefined if the model could not be had.
 */
export function sharpie() {
	if (!model) return;
	const red = new MeshStandardMaterial({ color: MARKER.color, roughness: 0.35 });
	const cap = new Mesh(model.cap, red);
	const barrel = new Mesh(printed(model.barrel), new MeshStandardMaterial({ map: printing(), roughness: 0.35 }));

	const axis = new Group();
	axis.add(cap, barrel);
	axis.position.z = -LENGTH / 2;
	// Turned about its length, from its clip straight toward the viewer.
	const roll = new Group();
	roll.add(axis);
	roll.rotation.z = 0.9;
	// Laid down, cap to -x. It rests on the cap and the barrel, and tips toward the barrel's end by the difference.
	const lying = new Group();
	lying.add(roll);
	lying.rotation.y = -Math.PI / 2;
	const tipped = new Group();
	tipped.add(lying);
	tipped.rotation.z = -Math.atan2(RADIUS.cap - RADIUS.barrel, CAP_FROM - 8);
	tipped.scale.setScalar(0.001 * UNITS);
	tipped.position.y = ((RADIUS.cap + RADIUS.barrel) / 2) * 0.001 * UNITS;
	const pen = new Group();
	pen.add(tipped);
	return pen;
}

// The barrel's printing is laid on by where round it and how far along it each corner is: across
// the picture is once round, from the side opposite the clip, so the clip's side is its middle;
// down it is along the barrel, from the cap's mouth at the top to the back end at the bottom. The
// seam is where the picture is plain grey, so nothing shows of it.
function printed(geometry: BufferGeometry) {
	const g = geometry.clone();
	const p = g.attributes.position;
	const uv: number[] = [];
	for (let i = 0; i < p.count; i++) {
		uv.push(Math.atan2(p.getY(i), p.getX(i)) / (2 * Math.PI) + 0.5, p.getZ(i) / CAP_FROM);
	}
	g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
	return g;
}

const GREY = '#d4d6d8';

/** Its name, in black, reading from the cap toward the back end, as a real one's does. */
function printing() {
	const W = 512;
	const H = 1024;
	const round = 2 * Math.PI * RADIUS.barrel; // millimetres across the picture
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.fillStyle = GREY;
	c.fillRect(0, 0, W, H);
	// Drawn in millimetres: along it, from the cap's mouth, runs down the picture; the letters'
	// tops are toward its right, which is up from the clip's side as it lies.
	c.setTransform(0, H / CAP_FROM, -W / round, 0, W / 2, 0);
	c.fillStyle = '#141414';
	c.textBaseline = 'middle';
	c.font = 'italic 700 9px Georgia, "DejaVu Serif", serif';
	c.fillText('Sharpie', 14, 0, 40);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}
