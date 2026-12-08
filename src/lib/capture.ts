// Shared by the page transitions (curtain.ts, roller.ts): both rasterise the visible page to an
// image and hand it to WebGL as a texture.

import { getFontEmbedCSS, toCanvas } from 'html-to-image';

let fontCSS: Promise<string> | undefined;

/**
 * Whether a transition should run at all; if not, navigate normally. This does not find out
 * whether a WebGL context can be had, because making one is slow (seconds, on a phone that is
 * drawing the scene as well): a transition that cannot have one throws as it is prepared.
 */
export function canAnimate(): boolean {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
	return 'WebGLRenderingContext' in window;
}

/** Start the slow part of capturing (inlining the web fonts) ahead of the click. */
export function warm(): void {
	fontCSS ??= getFontEmbedCSS(document.body).catch(() => '');
}

/** The size to capture and draw at: the viewport in CSS pixels, and the device pixel ratio. */
export function viewport() {
	return {
		width: document.documentElement.clientWidth,
		height: window.innerHeight,
		ratio: Math.min(window.devicePixelRatio || 1, 2),
	};
}

// Rasterising the page takes most of a second on a phone, which is a long time to wait after a
// tap. So where a tap is likely, the picture is taken ahead of it (see captureAhead), and kept
// with a note of the view it is of: the page, where it was scrolled to, and the window's size.
let ahead: { view: string; image: Promise<HTMLCanvasElement> } | undefined;

function viewOf(width: number, height: number, ratio: number) {
	return [location.pathname, window.scrollX, window.scrollY, width, height, ratio].join();
}

/** Start on the picture of the page as it is now, for a `capture` that may follow. */
export function captureAhead(): void {
	const { width, height, ratio } = viewport();
	const view = viewOf(width, height, ratio);
	if (ahead?.view === view) return;
	const image = rasterise(width, height, ratio);
	image.catch(() => {
		if (ahead?.image === image) ahead = undefined;
	});
	ahead = { view, image };
}

/**
 * Forget the picture taken ahead, because the page no longer looks like it: its view says where
 * the page was scrolled to, and nothing of what was on it. One still being taken is forgotten
 * too, and is not kept when it is done.
 */
export function forgetAhead(): void {
	ahead = undefined;
}

/**
 * Rasterise the part of the page that is currently on screen. The picture taken ahead is used,
 * if it is of this view; it is given out once, since whoever has it draws on the page next.
 */
export async function capture(width: number, height: number, ratio: number) {
	const kept = ahead;
	ahead = undefined;
	if (kept?.view === viewOf(width, height, ratio)) {
		try {
			return await kept.image;
		} catch {
			// It failed: take it again.
		}
	}
	return rasterise(width, height, ratio);
}

/**
 * The same picture, of a page that is nothing but one canvas over a black ground (the personal
 * side's scene), made by copying that canvas: no rasterising, so no wait. `across` and `down`
 * are the canvas's size on the page, in CSS pixels, from the window's top left corner.
 */
export function captureCanvas(
	source: HTMLCanvasElement,
	across: number,
	down: number,
	width: number,
	height: number,
	ratio: number,
) {
	const image = document.createElement('canvas');
	image.width = Math.round(width * ratio);
	image.height = Math.round(height * ratio);
	const context = image.getContext('2d');
	if (!context) throw new Error('no 2D canvas');
	context.fillStyle = '#000';
	context.fillRect(0, 0, image.width, image.height);
	context.drawImage(source, 0, 0, across * ratio, down * ratio);
	return image;
}

async function rasterise(width: number, height: number, ratio: number) {
	warm();
	// All that says which view this is a picture of is read here, before anything is waited for:
	// the caller has noted the view just now, and the page may scroll while the fonts are inlined.
	const root = document.documentElement;
	const scrolled = window.scrollY;
	const tall = root.scrollHeight;
	const backgroundColor = getComputedStyle(root).backgroundColor;
	const fontEmbedCSS = await fontCSS;
	const image = await toCanvas(document.body, {
		width,
		height,
		pixelRatio: ratio,
		fontEmbedCSS,
		backgroundColor,
		// Text nodes come through here too. Anything marked data-capture-skip is on the page only
		// for the length of a transition and is no part of the picture.
		filter: (node) => node.tagName !== 'SCRIPT' && !node.hasAttribute?.('data-capture-skip'),
		// The clone is the whole body, shifted up so the scrolled-to part fills the image. The
		// height override keeps the body's own background (the dot grid) behind all of it.
		style: {
			margin: '0',
			width: `${width}px`,
			height: `${tall}px`,
			transform: `translateY(${-scrolled}px)`,
		},
	});
	await printGrain(image, ratio);
	return image;
}

// The grain overlay (body::after in work.css) doesn't survive the capture, and without it the
// page visibly loses its texture the moment the capture replaces it. Print the same tile onto
// the image, at the same opacity and anchored to the viewport as the real one is.
async function printGrain(image: HTMLCanvasElement, ratio: number) {
	const grain = getComputedStyle(document.body, '::after');
	// Greedy on purpose: the tile is an SVG data URI with a `url(#…)` of its own inside it.
	const url = /^url\("(.*)"\)$/.exec(grain.backgroundImage)?.[1];
	const context = image.getContext('2d');
	if (!url || !context || grain.display === 'none') return;
	const tile = new Image();
	tile.src = url.replace(/\\"/g, '"');
	try {
		await tile.decode();
	} catch {
		return;
	}
	const pattern = context.createPattern(tile, 'repeat');
	if (!pattern) return;
	const scale = (parseFloat(grain.backgroundSize) || tile.width) / tile.width;
	context.save();
	context.globalAlpha = parseFloat(grain.opacity) || 0;
	context.scale(ratio * scale, ratio * scale);
	context.fillStyle = pattern;
	context.fillRect(0, 0, image.width, image.height);
	context.restore();
}

/**
 * What a transition draws with: a canvas, its WebGL context, its program (linked and in use),
 * and where in the program its uniforms and attributes are.
 */
export interface Stage {
	canvas: HTMLCanvasElement;
	gl: WebGLRenderingContext;
	program: WebGLProgram;
	uniform: Record<string, WebGLUniformLocation | null>;
	attribute: Record<string, number>;
}

/**
 * Make a transition's canvas, context and program, and look up the named uniforms and attributes.
 *
 * All of that is done ahead of the tap that wants it, once, and kept (see `strike`), because
 * each of those things makes the page wait for the graphics card to answer, and so for it to
 * finish whatever it has been given first. With the personal side's scene being drawn, that is a
 * wait of seconds on a phone. What is left for the tap to do (see `overlay`, `upload`) only
 * gives the card more to do, and waits for nothing.
 */
export function stage(
	attributes: WebGLContextAttributes,
	vertex: string,
	fragment: string,
	uniforms: string[],
	inputs: string[],
): Stage {
	const canvas = document.createElement('canvas');
	canvas.setAttribute('aria-hidden', 'true');
	const gl = canvas.getContext('webgl', attributes);
	if (!gl) throw new Error('WebGL unavailable');
	const program = link(gl, vertex, fragment);
	return {
		canvas,
		gl,
		program,
		uniform: Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(program, name)])),
		attribute: Object.fromEntries(inputs.map((name) => [name, gl.getAttribLocation(program, name)])),
	};
}

/**
 * Size a transition's canvas to the viewport, fixed over the page and transparent to the pointer.
 * Sizing it is one of the things that waits for the graphics card, so it is done ahead as well,
 * and here only if the size has changed since.
 */
export function overlay(canvas: HTMLCanvasElement, width: number, height: number, ratio: number) {
	const across = Math.round(width * ratio);
	const down = Math.round(height * ratio);
	if (canvas.width !== across) canvas.width = across;
	if (canvas.height !== down) canvas.height = down;
	// Above the grain overlay (9999).
	canvas.style.cssText = `position:fixed;top:0;left:0;width:${width}px;height:${height}px;z-index:10001;pointer-events:none;`;
}

/** Size a transition's canvas for the viewport as it is now, ahead of its being wanted. */
export function fit(canvas: HTMLCanvasElement) {
	const { width, height, ratio } = viewport();
	overlay(canvas, width, height, ratio);
}

/**
 * Take a transition's canvas off the page when it is done, and free what it drew with. The
 * context is kept for the next time, at next to no size.
 */
export function strike({ canvas, gl }: Stage, used: (WebGLBuffer | WebGLTexture | null)[]) {
	canvas.remove();
	for (const one of used) {
		if (one instanceof WebGLTexture) gl.deleteTexture(one);
		else if (one) gl.deleteBuffer(one);
	}
	canvas.width = canvas.height = 1;
}

export function compile(gl: WebGLRenderingContext, type: number, source: string) {
	const shader = gl.createShader(type)!;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed to compile');
	}
	return shader;
}

export function link(gl: WebGLRenderingContext, vertex: string, fragment: string) {
	const program = gl.createProgram()!;
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? 'program failed to link');
	}
	gl.useProgram(program);
	return program;
}

/** Upload the captured page as the bound 2D texture, which is returned. */
export function upload(gl: WebGLRenderingContext, image: HTMLCanvasElement) {
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	return texture;
}
