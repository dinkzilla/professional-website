// Pacing the building of the scene. The scene is built on the page's one thread, in the
// background of a page the visitor is using (see ready.ts), and building it all in one go holds
// that page up for seconds on a phone: nothing answers a tap until it is done. So the building is
// done a piece at a time, and between pieces it takes a breath (see `breath`), which lets the
// page see to whatever has happened meanwhile.
//
// A page transition (#lib/curtain.ts) wants the thread, and the graphics card, to itself for as
// long as it lasts, so the building can also be told to wait (see `pause`).
//
// This module is small and loads none of the scene, so any page can import it.

const SLICE_MS = 8; // how long the building goes on for before it lets the page in

let since = 0; // when the building last let the page in
let pauses = 0; // how many things have told it to wait and not yet let it go
let waiting: (() => void)[] = [];

/** Let the page see to its own business, if the building has gone on for long enough. */
export async function breath(): Promise<void> {
	if (!pauses && performance.now() - since < SLICE_MS) return;
	await yielded();
	while (pauses) await new Promise<void>((go) => waiting.push(go));
	since = performance.now();
}

/** Always let the page in, however short a time it is since it last was: before a long piece. */
export function deepBreath(): Promise<void> {
	since = 0;
	return breath();
}

// Where the browser cannot be asked to let the page in (see `yielded`), the building posts itself
// a message and carries on when that arrives. A timer would do the same, but timers set one from
// another, as these would be, are made to wait 4 ms each, and about a second each in a tab that is
// not showing, which would stretch the building by half and all but stop it there.
let channel: MessageChannel | undefined;
let posted: (() => void)[] = [];

function yielded(): Promise<void> {
	// Where the browser can be asked for exactly this, what is waiting to be seen to (a tap, a
	// frame) is, and the building carries straight on after it.
	const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
	if (scheduler?.yield) return scheduler.yield();
	if (typeof MessageChannel === 'undefined') return new Promise((go) => setTimeout(go, 0));
	if (!channel) {
		channel = new MessageChannel();
		channel.port1.onmessage = () => {
			const go = posted;
			posted = [];
			for (const one of go) one();
		};
	}
	return new Promise((go) => {
		posted.push(go);
		channel!.port2.postMessage(0);
	});
}

/** When nothing is having the building wait: now, or once what is has let it go. */
export function unpaused(): Promise<void> {
	return pauses ? new Promise((go) => waiting.push(go)) : Promise.resolve();
}

/**
 * Have the building wait, from its next breath, until the function this returns is called. More
 * than one thing can ask at once: it waits for them all.
 */
export function pause(): () => void {
	pauses++;
	let over = false;
	return () => {
		if (over) return;
		over = true;
		if (--pauses) return;
		const go = waiting;
		waiting = [];
		for (const one of go) one();
	};
}
