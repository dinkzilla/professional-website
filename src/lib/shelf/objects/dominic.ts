// Dominic, the grey and white cat, asleep (room.ts places him).

import {
	BufferGeometry,
	CapsuleGeometry,
	Color,
	ConeGeometry,
	DataTexture,
	Float32BufferAttribute,
	Group,
	InstancedBufferAttribute,
	InstancedMesh,
	LinearFilter,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	ObjectSpaceNormalMap,
	ShaderChunk,
	SphereGeometry,
	SRGBColorSpace,
	TextureLoader,
	Vector3,
	type Material,
	type Texture
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import coatColour from '#lib/assets/models/dominic-colour.webp';
import coatNormal from '#lib/assets/models/dominic-normal.webp';
import catMesh from '#lib/assets/models/dominic.glb?url';
import { blown } from '../tie.ts';
import type { Works } from '../types.ts';

// Dominic as modelled, once fetched: a tabby and white cat, a little fat, asleep face down in a loaf
// with a foreleg along his chest and his tail round his rump. He is in metres, lying on y = 0 along
// x, with his head at -x and his left side toward +z, which is the side he is to be seen from. His
// shape was fitted to photos of him asleep like that, and his colour is those photos', laid on his
// shape (see model-originals/dominic, which also says how).
//
// The mesh is his skin, a little under where his coat's surface is. Each of its corners says how
// his coat lies there (the attribute _fur: which way the hairs run, and how thick the coat is, as a
// share of FUR.thickest), and the coat is drawn over the skin from that.
let model: { skin: BufferGeometry; map: Texture; normalMap: Texture } | undefined;

// How far his side rises as he breathes in, in his own metres, and how long a breath takes him.
const BREATH = { rise: 0.0045, seconds: 3.6 };

// His coat is drawn as shells: copies of his skin, each a little further out along the hairs than
// the last, and each showing only the hairs that reach that far. This many of them.
const SHELLS = 14;
const FUR = {
	thickest: 0.0127, // metres: the mesh gives the coat's thickness at each corner as a share of this
	strands: 1150, // hairs across the whole of the textures' layout: on him, one about every 0.7 mm
	// How far the tips lean along the lie of the coat, as a share of its thickness. Little: his colour is a
	// photo of his coat, stripes and all, and every shell is drawn with it, so tips that lean far smear it.
	comb: 0.25,
	wrap: 0.12, // how far round from the light a hair is still lit: fur has no hard edge to its shade
	rim: 0.3, // and how much further round the tips of the hairs are, which stand out of his shade into the light
	// But not low on his flank from his tail's tip back. That stretch of him leans back behind his tail, and
	// would take the sun that comes over his back all the way down his shaded side, which then has no shade:
	// the rest of him is in its way there. So none of this below the first of these heights (his own metres),
	// all of it above the second, and that only from about the first of `behind` back along him (all of it
	// forward of that: his face and foreleg are low too, and do take it).
	over: [0.03, 0.08],
	behind: [-0.02, 0.06],
	// The light that the sunlit floor throws back up at him, at full strength (it dims with the room).
	bounce: new Color(0.25, 0.18, 0.13)
};

// Where he lies on the boards little light gets in, whatever the sun is doing: the floor under him
// and close round him is in his shade, and so is the foot of his coat.
const LAIN = {
	cell: 0.003, // metres: the shade on the floor is a picture of this grain, made from his shape
	margin: 0.07, // how far past him the picture runs, which is further than the shade does
	// The shade is two, one over the other, each soft over about this far and this dark at its deepest:
	close: { soft: 0.004, dark: 0.6 }, // the dark line right where his coat meets the boards
	round: { soft: 0.02, dark: 0.35 }, // and the dimness round him, where he hides some of the room from them
	// How far up him his own foot is shaded here. Not far: his colour has the shade of his own hollows worked
	// into it where he meets the floor and along his tail (bake.mjs), and this is only the last of the light going.
	up: 0.022,
	direct: 0.5, // how much of a lamp's or the sun's light the very foot of his coat loses, where it faces down
	indirect: 0.85 // and how much of the light of the room at large
};

/** Fetch his model, which is to be done before the room is built. If it cannot be had, a stand-in is built instead. */
export async function loadDominic() {
	const textures = new TextureLoader();
	// Laid out for the model's own texture coordinates, which run the other way up from three's.
	const texture = async (url: string) => {
		const t = await textures.loadAsync(url);
		t.flipY = false;
		t.anisotropy = 8;
		return t;
	};
	try {
		const [gltf, map, normalMap] = await Promise.all([new GLTFLoader().loadAsync(catMesh), texture(coatColour), texture(coatNormal)]);
		const part = (name: string) => (gltf.scene.getObjectByName(name) as Mesh | undefined)?.geometry;
		const skin = part('dominic');
		if (!skin) return;
		map.colorSpace = SRGBColorSpace;
		model = { skin, map, normalMap };
	} catch {
		// The stand-in will do.
	}
}

/**
 * How a shader here leaves a pixel partly covered, given how much of it is (alpha). Where the
 * canvas is multisampled, that many of the pixel's samples take it (alphaToCoverage). Where it is
 * not, the pixel is taken or left whole, by chance, as often as it is covered. A pixel's chance is
 * fixed by where it is on the screen (and `salt`), so nothing flickers while nothing moves.
 */
const partly = (multisampled: boolean, salt: string) =>
	multisampled
		? 'if ( diffuseColor.a < 0.03 ) discard;'
		: `if ( diffuseColor.a < fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 37.0 * ( ${salt} ), vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
			diffuseColor.a = 1.0;`;

/**
 * The material of his skin (`shells` false) or of the coat drawn over it. All of his colour is in
 * the one picture, which is from photos of him and so has the shade of his hollows and the look of
 * his fur in it. The other says which way his surface faces at each point, in his own axes: there
 * are too few triangles to carry that, or to lay a tangent-space map on without seams.
 */
function coat(map: Texture, normalMap: Texture, shells: boolean, breath: { value: number }, bounce: { value: Color }) {
	const material = new MeshStandardMaterial({
		map,
		normalMap,
		normalMapType: ObjectSpaceNormalMap,
		roughness: 0.95,
		// The coat's edge is soft: where a hair only half covers a pixel, half the pixel's samples take it.
		alphaToCoverage: shells
	});
	material.defines = { ...material.defines, [shells ? 'FUR_SHELL' : 'FUR_SKIN']: '' };
	material.onBeforeCompile = (shader, renderer) => {
		const multisampled = renderer.getContextAttributes().antialias === true;
		shader.uniforms.breath = breath;
		shader.uniforms.bounce = bounce;
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>
				uniform float breath;
				attribute vec4 _fur;
				varying float vThick;
				varying float vHeight;
				varying float vAlong;
				#ifdef FUR_SHELL
					attribute float shell;
					varying float vShell;
				#endif`
			)
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
				// He breathes: his back and sides swell out along their normals and sink again, most over
				// his ribs and not at all where he lies on the floor, or in his head.
				float ribs = smoothstep( 0.2, 0.04, distance( position, vec3( 0.02, 0.07, 0.0 ) ) ) * smoothstep( 0.005, 0.07, position.y );
				transformed += normal * ( breath * ribs );
				vThick = _fur.w * ${FUR.thickest};
				#ifdef FUR_SHELL
					// This shell's share of the way out along the hairs, whose tips lean along the lie of the coat.
					transformed += ( normal * shell + _fur.xyz * ( ${FUR.comb.toFixed(2)} * shell * shell ) ) * vThick;
					vShell = shell;
				#endif
				vHeight = transformed.y;
				vAlong = position.x;`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				uniform vec3 bounce;
				varying float vThick;
				varying float vHeight;
				varying float vAlong;
				#ifdef FUR_SHELL
					varying float vShell;
				#endif
				// How far this point of him is shut in by the boards he lies on: wholly at the very foot
				// of him where he faces down, not at all higher up.
				float shut;
				// How much of a light his coat takes here, from the cosine of the angle it strikes him at.
				// Fur is lit a little way round past where a hard surface would fall into its own shade,
				// and its tips further round than its roots.
				float coatLit( float dotNL ) {
					#ifdef FUR_SHELL
						float wrap = ${FUR.wrap.toFixed(2)} + ${FUR.rim.toFixed(2)} * vShell * vShell;
					#else
						float wrap = ${FUR.wrap.toFixed(2)};
					#endif
					wrap *= mix( 1.0, smoothstep( ${FUR.over[0].toFixed(3)}, ${FUR.over[1].toFixed(3)}, vHeight ), smoothstep( ${FUR.behind[0].toFixed(3)}, ${FUR.behind[1].toFixed(3)}, vAlong ) );
					return saturate( ( dotNL + wrap ) / ( 1.0 + wrap ) ) * ( 1.0 - ${LAIN.direct.toFixed(2)} * shut );
				}
				#ifdef FUR_SHELL
					float strandHash( vec2 p ) {
						vec3 q = fract( vec3( p.xyx ) * 0.1031 );
						q += dot( q, q.yzx + 33.33 );
						return fract( ( q.x + q.y ) * q.z );
					}
					float tuftNoise( vec2 p ) {
						vec2 i = floor( p ), f = fract( p );
						f = f * f * ( 3.0 - 2.0 * f );
						return mix( mix( strandHash( i ), strandHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( strandHash( i + vec2( 0.0, 1.0 ) ), strandHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
					}
				#endif`
			)
			.replace(
				'#include <map_fragment>',
				`#include <map_fragment>
				#ifdef FUR_SHELL
					// Where he has no coat to speak of, his skin is all there is to draw.
					if ( vThick < 0.0004 ) discard;
					// The hairs: one to each cell of a grid over the textures' layout, each its own length
					// (as a share of the coat's thickness), thick at the root and coming to a point.
					vec2 st = vMapUv * ${FUR.strands.toFixed(1)};
					float perPixel = max( fwidth( st.x ), fwidth( st.y ) );
					vec2 cell = floor( st );
					vec2 off = fract( st ) - ( 0.25 + 0.5 * vec2( strandHash( cell + 17.3 ), strandHash( cell + 41.7 ) ) );
					float reach = 0.45 + 0.55 * strandHash( cell );
					// The coat lies in locks, some longer than others: this shell is that much nearer the
					// tips of some than of others.
					float lock = mix( tuftNoise( st / 5.0 ), tuftNoise( st / 12.0 ), 0.5 );
					float up = min( 1.0, vShell / ( 0.8 + 0.4 * tuftNoise( st / 23.0 ) ) );
					float inside = ( 1.0 - up / reach ) - 4.0 * dot( off, off );
					float hair = clamp( inside / max( 4.0 * perPixel, 1e-4 ) + 0.5, 0.0, 1.0 );
					// From further off, where a pixel takes in many hairs, it is the locks that show: each
					// stands this high, and tapers to that over the last of it. So his outline is locks of
					// fur, not a haze. What haze is left is jittered from pixel to pixel and shell to shell,
					// or the shells would show at his outline as so many contours.
					float tall = 0.6 + 0.4 * lock;
					float jitter = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 37.0 * vShell, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
					float cover = clamp( ( tall - up ) / 0.3 + 0.5 + 0.12 * jitter, 0.0, 1.0 );
					float far = smoothstep( 0.3, 0.9, perPixel );
					diffuseColor.a = mix( hair, cover, far );
					// A little darker toward the roots, where less light gets in (only a little: the photos his
					// colour is from have that in them); and no two hairs quite one shade.
					diffuseColor.rgb *= mix( 0.9, 1.06, clamp( up / mix( 1.0, tall, far ), 0.0, 1.0 ) ) * mix( 0.88 + 0.24 * strandHash( cell + 7.1 ), 1.0, far );
					${partly(multisampled, 'vShell + 0.31')}
				#else
					// The skin under a thick coat is in its shade.
					diffuseColor.rgb *= mix( 1.0, 0.9, smoothstep( 0.0005, 0.004, vThick ) );
				#endif`
			)
			// Only what his coat scatters is lit round past its own shade (coatLit): what little it shines
			// is left as three has it, which is nothing where the light does not strike it. (Lit round
			// there too, a point turned from both the light and the eye shines without limit.)
			.replace(
				'#include <lights_physical_pars_fragment>',
				ShaderChunk.lights_physical_pars_fragment.replace(
					'reflectedLight.directDiffuse += irradiance * diffuseBRDF',
					'reflectedLight.directDiffuse += coatLit( dot( geometryNormal, directLight.direction ) ) * directLight.color * diffuseBRDF'
				)
			)
			// And he is lit from below by what the floor throws back: nothing on what faces up, most on
			// what faces down. Less of that, and of the room's light, gets in at his foot.
			.replace(
				'#include <lights_fragment_begin>',
				`float down = 0.5 - 0.5 * dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
				shut = ( 1.0 - smoothstep( 0.0, ${LAIN.up.toFixed(3)}, vHeight ) ) * mix( 0.35, 1.0, down );
				#include <lights_fragment_begin>
				irradiance = ( irradiance + bounce * down ) * ( 1.0 - ${LAIN.indirect.toFixed(2)} * shut );`
			);
	};
	return material;
}

/**
 * The shade he keeps the boards in where he lies on them (LAIN): a flat piece just over the floor,
 * black and clear by turns as a picture made here says. The picture is of his coat's outline from
 * above, softened twice over, closely and widely, so that it is darkest right under his edge and
 * gone a little way off.
 */
function lain(skin: BufferGeometry) {
	const position = skin.getAttribute('position');
	const normal = skin.getAttribute('normal');
	const fur = skin.getAttribute('_fur');
	const index = skin.index!;
	// His coat's surface, which is what meets the boards: each corner of his skin, out by its coat.
	const at = (i: number) => {
		const out = fur.getW(i) * FUR.thickest;
		return [position.getX(i) + normal.getX(i) * out, position.getZ(i) + normal.getZ(i) * out] as const;
	};
	let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
	for (let i = 0; i < position.count; i++) {
		const [x, z] = at(i);
		[x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
	}
	[x0, z0, x1, z1] = [x0 - LAIN.margin, z0 - LAIN.margin, x1 + LAIN.margin, z1 + LAIN.margin];
	const w = Math.ceil((x1 - x0) / LAIN.cell);
	const h = Math.ceil((z1 - z0) / LAIN.cell);

	// Which cells of the picture he is over: those whose middles are inside any of his triangles, seen from above.
	const over = new Float32Array(w * h);
	for (let t = 0; t < index.count; t += 3) {
		const [[ax, az], [bx, bz], [cx, cz]] = [at(index.getX(t)), at(index.getX(t + 1)), at(index.getX(t + 2))];
		const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
		if (area === 0) continue;
		const cells = (lo: number, hi: number, from: number, count: number) =>
			[Math.max(0, Math.floor((lo - from) / LAIN.cell)), Math.min(count - 1, Math.ceil((hi - from) / LAIN.cell))] as const;
		const [i0, i1] = cells(Math.min(ax, bx, cx), Math.max(ax, bx, cx), x0, w);
		const [j0, j1] = cells(Math.min(az, bz, cz), Math.max(az, bz, cz), z0, h);
		for (let j = j0; j <= j1; j++) {
			for (let i = i0; i <= i1; i++) {
				const [x, z] = [x0 + (i + 0.5) * LAIN.cell, z0 + (j + 0.5) * LAIN.cell];
				const u = ((bx - x) * (cz - z) - (bz - z) * (cx - x)) / area;
				const v = ((cx - x) * (az - z) - (cz - z) * (ax - x)) / area;
				if (u >= 0 && v >= 0 && u + v <= 1) over[j * w + i] = 1;
			}
		}
	}

	// Softened over about `soft` metres: averaged over a run of cells, along and then across, three times.
	const softened = (soft: number) => {
		const run = Math.max(1, Math.round(soft / LAIN.cell));
		let from = Float32Array.from(over);
		let to = new Float32Array(w * h);
		for (let pass = 0; pass < 6; pass++) {
			const [count, lines, step, stride] = pass % 2 ? [h, w, w, 1] : [w, h, 1, w];
			for (let line = 0; line < lines; line++) {
				for (let k = 0; k < count; k++) {
					let sum = 0;
					for (let d = -run; d <= run; d++) sum += from[line * stride + Math.min(count - 1, Math.max(0, k + d)) * step];
					to[line * stride + k * step] = sum / (2 * run + 1);
				}
			}
			[from, to] = [to, from];
		}
		return from;
	};
	const close = softened(LAIN.close.soft);
	const round = softened(LAIN.round.soft);
	const picture = new Uint8Array(w * h * 4);
	for (let i = 0; i < w * h; i++) picture[i * 4 + 3] = 255 * (1 - (1 - LAIN.close.dark * close[i]) * (1 - LAIN.round.dark * round[i]));
	const shade = new DataTexture(picture, w, h);
	shade.magFilter = LinearFilter;
	shade.minFilter = LinearFilter;
	shade.needsUpdate = true;

	// Just clear of the boards, facing up, with the picture's first row at its -z edge.
	const y = 0.0006;
	[x1, z1] = [x0 + w * LAIN.cell, z0 + h * LAIN.cell];
	const flat = new BufferGeometry();
	flat.setAttribute('position', new Float32BufferAttribute([x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1], 3));
	flat.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
	flat.setIndex([0, 2, 1, 2, 3, 1]);
	return new Mesh(flat, new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
}

/**
 * Dominic, lying about the origin as his model does (see above), in metres. What moves of him is
 * in the group's userData.works, for the scene to run. Only his skin casts a shadow: the rest of
 * him is marked (userData.shadowless) as casting none. The shade he keeps the floor in where he
 * touches it, which no lamp's shadow gives, comes with him (lain).
 */
export function dominic() {
	const cat = new Group();
	if (model) {
		const { skin, map, normalMap } = model;
		const breath = { value: 0 };
		const bounce = { value: FUR.bounce.clone() };
		const body = new Mesh(skin, coat(map, normalMap, false, breath, bounce));
		cat.add(body);

		// The coat: the same mesh drawn again for every shell, each told how far out it is.
		const hairs = new BufferGeometry();
		hairs.setIndex(skin.index);
		for (const name of ['position', 'normal', 'uv', '_fur']) hairs.setAttribute(name, skin.getAttribute(name));
		hairs.setAttribute('shell', new InstancedBufferAttribute(Float32Array.from({ length: SHELLS }, (_, i) => (i + 1) / SHELLS), 1));
		const fur = new InstancedMesh(hairs, coat(map, normalMap, true, breath, bounce), SHELLS);
		fur.userData.shadowless = true;
		cat.add(fur, lain(skin));

		// In and out, a little quicker in than out, with a rest before the next. Still, he is breathed out.
		const pose = (t: number, strength: number) => {
			const at = (t / BREATH.seconds) % 1;
			const ease = (x: number) => x * x * (3 - 2 * x);
			const full = at < 0.38 ? ease(at / 0.38) : at < 0.88 ? 1 - ease((at - 0.38) / 0.5) : 0;
			breath.value = BREATH.rise * full * strength;
		};
		const works: Works = {
			...blown(body, pose),
			// His breathing is in how he is drawn, which his shadow is not: it lies still.
			stirs: undefined,
			// The floor throws less light back at him when the room's lights are down.
			dim: (share) => bounce.value.copy(FUR.bounce).multiplyScalar(1 - share)
		};
		cat.userData.works = works;
		return cat;
	}

	// The stand-in: a few round shapes of about his size and colours, lying the same way.
	const fur = new MeshStandardMaterial({ color: 0x8b8e94, roughness: 0.95 });
	const snow = new MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.95 });
	const blob = (r: number, material: Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
		const m = new Mesh(new SphereGeometry(r, 24, 16), material);
		m.position.set(x, y, z);
		m.scale.set(sx, sy, sz);
		cat.add(m);
	};
	blob(0.1, fur, 0.03, 0.09, 0, 2.1, 1, 1.25); // his back and sides
	blob(0.075, snow, -0.15, 0.065, 0.02, 1, 0.95, 1.1); // chest and collar
	blob(0.056, fur, -0.245, 0.068, 0.05); // head, down on his paws
	blob(0.032, snow, -0.275, 0.05, 0.085, 1, 0.8, 1); // muzzle and chin
	for (const [x, z] of [
		[-0.262, 0.012],
		[-0.215, 0.07]
	]) {
		const ear = new Mesh(new ConeGeometry(0.022, 0.05, 4), fur);
		ear.position.set(x, 0.135, z);
		cat.add(ear);
	}
	const tail = new Mesh(new CapsuleGeometry(0.024, 0.2, 4, 10), fur);
	tail.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(1, 0, 0.12).normalize());
	tail.position.set(0.1, 0.025, 0.155);
	cat.add(tail);
	return cat;
}
