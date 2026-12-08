// What the building of the scene has got to. The personal page shows it while it waits (see
// src/routes/personal/+page.svelte): a log of the steps, each timed, over a drawing of the room
// whose boxes fill in as the things they stand for are built. Every step is one the scene really
// takes, named for the call that takes it, and is reported from where it is taken (ready.ts and
// scene.ts).
//
// The building often starts before that page is visited (see ready.ts), so what has happened is
// kept, and a page that comes to it late is told all of it. One that comes to it when it is all
// over can have it gone through again, quickly (see `replay`).
//
// This module is small and loads none of the scene, so any page can import it.

/** One step: a line of the log. */
export interface Step {
	/** The call that does it, as the log shows it. */
	call: string;
	/** How long it took, in ms; not there while it is still going. */
	took?: number;
	/** How many of what it works through it has done, and how many there are, if it counts. */
	done?: number;
	of?: number;
}

export interface Progress {
	steps: Step[];
	/** What has been built, by the names the drawing has them under (see outline in scene.ts). */
	built: string[];
	/** The building stopped short: there is no scene. */
	failed: boolean;
}

let progress: Progress = { steps: [], built: [], failed: false };
let began = 0; // when the step that is going began
// What it had got to each time a step began or something in the drawing was made, in order.
let history: Progress[] = [];
const watching = new Set<(progress: Progress) => void>();

function tell(keep = true) {
	// A new object each time, which is what tells a page that it has changed.
	progress = { ...progress };
	if (keep) history.push({ ...progress, steps: progress.steps.map((step) => ({ ...step })) });
	for (const one of watching) one(progress);
}

function finish() {
	const last = progress.steps.at(-1);
	if (last && last.took === undefined) last.took = performance.now() - began;
}

/** A step begins, and the one before it is over. `of` is how many things it works through. */
export function step(call: string, of?: number) {
	finish();
	began = performance.now();
	progress.steps = [...progress.steps, { call, of, done: of === undefined ? undefined : 0 }];
	tell();
}

/** One more of what the step works through is done: `name`, if it is in the drawing. */
export function made(name?: string) {
	const last = progress.steps.at(-1);
	if (last?.done !== undefined) last.done++;
	if (name) progress.built = [...progress.built, name];
	// What is only counted (there are a lot of those) is not gone through again one by one.
	tell(!!name);
}

/** The last step is over, and so is the building. */
export function finished() {
	finish();
	tell();
}

/** The building stopped where it was. */
export function stopped() {
	progress.failed = true;
	tell();
}

/** Forget it all: the building is to be tried again. */
export function reset() {
	progress = { steps: [], built: [], failed: false };
	history = [];
	tell(false);
}

/**
 * Go through what the building did again, from the start, in `over` ms: `told` is told what it
 * had got to, a step at a time. Returns what stops it short.
 */
export function replay(told: (progress: Progress) => void, over: number, done: () => void): () => void {
	const all = history;
	const from = performance.now();
	let at = -1;
	let frame = requestAnimationFrame(function next(now) {
		const to = Math.min(all.length - 1, Math.floor(((now - from) / over) * all.length));
		if (to > at) told(all[(at = to)]);
		if (at < all.length - 1) frame = requestAnimationFrame(next);
		else done();
	});
	return () => cancelAnimationFrame(frame);
}

/**
 * Be told what the building has got to: now, and whenever that changes. Returns what stops the
 * telling.
 */
export function watch(told: (progress: Progress) => void): () => void {
	watching.add(told);
	told(progress);
	return () => watching.delete(told);
}
