// What the cassette player plays, and what its display shows of it.
//
// A cassette may carry a podcast: the address of its feed, which is fetched by the visitor's
// browser, so that what is on the cassette is whatever the feed has in it at the time. The player
// plays the newest episode first. The display shows the name of the one that is cued, running
// across it from right to left, over and over. The back and next keys go from one episode to
// another, round the ends of the list, except that the back key takes one that has been started
// to its beginning, and the play key plays, or pauses what is playing. The play key is lit from
// behind, through its sign, which is clear: blue while it plays, red while it is paused, and dark
// without a cassette that has something on it. The eject key is lit blue the same way while there
// is a cassette in. When one
// ends, the one after it (the next oldest) plays, and the oldest is the end of the tape.
//
// Or it may carry an album: its tracks, in their order. The player plays them as it plays
// episodes, from the first, and the last is the end of the tape.
//
// The player (see cassette.ts) is told here what its keys do, and the cassettes' moves (see
// tapes.ts) say here when one has gone in or come out.

import { Color, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { glyph } from '#lib/video-module/oled.ts';
import { printed } from '../parts.ts';

/** An episode, or a track: its name, and where its sound is. */
export interface Recording {
	title: string;
	audio: string;
}

export type Key = 'back' | 'play' | 'next';

// The display is a grid of dots, this many down. A character is five dots across and eight
// down (the last of them for what hangs below the line), and they are set a dot apart.
const ROWS = 12;
const TOP = 2; // dots above a character
const ADVANCE = 6;
const DOT = 8; // canvas pixels to a dot, each way
const STEP_MS = 45; // from one dot to the next, as the name runs across
const GLASS = '#050d0e';
const OFF = '#0c2023'; // a dot that is not lit still shows, faintly
const LIT = '#7df2dc';

let canvas: HTMLCanvasElement | undefined;
let glow: MeshBasicMaterial | undefined;
let face: Object3D | undefined; // the part of the player the display is on
let columns = 0;

// The name being shown, in what the display's font has, and how far across it has run.
let line = '';
let run = 0;
let timer: ReturnType<typeof setInterval> | undefined;
// While the scene is on a page: has it drawn again.
let redraw: ((showing?: Object3D) => boolean) | undefined;

// --- The feeds ----------------------------------------------------------------------------------

// A feed is not fetched again until it is this old.
const FRESH_MS = 5 * 60 * 1000;
/** What each feed had in it when it was last fetched, newest first, and when that was asked for. */
const feeds = new Map<string, { asked: number; episodes: Recording[] }>();

/** The episodes in a feed, newest first. */
function episodes(xml: string): Recording[] {
	const feed = new DOMParser().parseFromString(xml, 'text/xml');
	return [...feed.querySelectorAll('item')]
		.map((item) => ({
			title: item.querySelector('title')?.textContent?.trim() ?? '',
			audio: item.querySelector('enclosure')?.getAttribute('url') ?? '',
			date: Date.parse(item.querySelector('pubDate')?.textContent ?? '') || 0
		}))
		.filter((episode) => /^https?:\/\//.test(episode.audio))
		.sort((a, b) => b.date - a.date)
		.map(({ title, audio }) => ({ title, audio }));
}

/** Fetch a feed, unless it was fetched lately. One that cannot be had is left as it was. */
function refresh(url: string) {
	const had = feeds.get(url) ?? { asked: 0, episodes: [] };
	feeds.set(url, had);
	if (Date.now() - had.asked < FRESH_MS) return;
	had.asked = Date.now();
	fetch(url)
		.then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
		.then((xml) => {
			had.episodes = episodes(xml);
			// The cassette went in before its feed came: it plays now.
			if (seated && feed === url && !list.length) inserted();
		})
		.catch(() => {
			// It is asked for again the next time it is wanted.
			had.asked = 0;
		});
}

/** There is a cassette that carries this feed. */
export function carries(url: string) {
	if (!feeds.has(url)) feeds.set(url, { asked: 0, episodes: [] });
	// A scene built while another is already on its page.
	if (redraw) refresh(url);
}

// --- The display --------------------------------------------------------------------------------

/** A name as the display can show it: its font has only the plain characters. */
const plain = (text: string) =>
	text
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[‘’]/g, "'")
		.replace(/[“”]/g, '"')
		.replace(/[–—]/g, '-')
		.replace(/…/g, '...');

function paint() {
	if (!canvas || !glow) return;
	const c = canvas.getContext('2d')!;
	c.fillStyle = GLASS;
	c.fillRect(0, 0, canvas.width, canvas.height);
	for (let x = 0; x < columns; x++) {
		// The name comes in at the right-hand edge: this is how far along it this column of dots is.
		const along = x - columns + run;
		const within = along % ADVANCE;
		const rows =
			line && along >= 0 && along < line.length * ADVANCE && within < 5
				? parseInt(glyph(line.charCodeAt(Math.floor(along / ADVANCE))).slice(within * 2, within * 2 + 2), 16)
				: 0;
		for (let y = 0; y < ROWS; y++) {
			const row = y - TOP;
			c.fillStyle = row >= 0 && row < 8 && rows & (1 << row) ? LIT : OFF;
			c.fillRect(x * DOT + 1, y * DOT + 1, DOT - 2, DOT - 2);
		}
	}
	glow.map!.needsUpdate = true;
	redraw?.(face);
}

/** Run the name across the display for as long as there is one and the scene is on a page. */
function running() {
	const on = !!line && !!redraw;
	if (on && !timer) {
		timer = setInterval(() => {
			// Once the last of it has gone off the left-hand edge, it comes in again.
			run = (run + 1) % (columns + line.length * ADVANCE);
			// The name runs on whether or not the display is in view, but is only drawn on it there.
			if (!redraw || !face || redraw(face)) paint();
		}, STEP_MS);
	} else if (!on && timer) {
		clearInterval(timer);
		timer = undefined;
	}
}

function show(text: string) {
	line = plain(text);
	run = 0;
	paint();
	running();
}

/**
 * What the display's glass is made of, for a glass `w` by `h`. It gives out light of its own, so
 * it is not lit by the room.
 */
export function readout(w: number, h: number) {
	columns = Math.round((w / h) * ROWS);
	canvas = document.createElement('canvas');
	canvas.width = columns * DOT;
	canvas.height = ROWS * DOT;
	glow = new MeshBasicMaterial({ map: printed(canvas), toneMapped: false });
	paint();
	return glow;
}

/** The part of the player the display is on: a name is only worth running across it in view. */
export function shownOn(part: Object3D) {
	face = part;
}

// --- The keys' lights ---------------------------------------------------------------------------

const BLUE = new Color(0x2a6cff);
const RED = new Color(0xff2211);
let lamps: { play: MeshStandardMaterial; eject: MeshStandardMaterial } | undefined;
let dimmed = 0; // the share the room's lights are down by

/**
 * What the play and eject keys' signs are made of: this, the other keys' signs, when the light
 * behind one is off, and glowing with it when it is on. The last player built has the lights.
 */
export function backlights(sign: MeshStandardMaterial) {
	lamps = { play: sign.clone(), eject: sign.clone() };
	light();
	return lamps;
}

/** Light the keys for what the player is doing now, and have the scene drawn again to show them. */
function light() {
	if (!lamps) return;
	const { play, eject } = lamps;
	if (seated && list.length) play.emissive.copy(sound?.paused === false ? BLUE : RED);
	else play.emissive.setScalar(0);
	// The eject key is lit while there is a cassette in, whether or not there is anything on it.
	if (seated) eject.emissive.copy(BLUE);
	else eject.emissive.setScalar(0);
	play.emissiveIntensity = eject.emissiveIntensity = 1 - dimmed;
	redraw?.();
}

// --- The sound ----------------------------------------------------------------------------------

let sound: HTMLAudioElement | undefined;
// Of the cassette that is in the player, or on its way in: its feed, or its album.
let feed: string | undefined;
let album: Recording[] | undefined;
let list: Recording[] = [];
let at = 0;
let seated = false; // the cassette is in, and the door is shut on it
let playing = false; // it is meant to be playing, whether or not any of it has arrived yet
// One that is further in than this many seconds has been started, and the back key takes it to
// its beginning. Short of that the key goes to the one before, so two presses still get there.
const STARTED_S = 2;

/** What is on that cassette, first to play first: of a feed, as much as has come. */
const carried = () => album ?? ((feed && feeds.get(feed)?.episodes) || []);

function player() {
	if (sound) return sound;
	sound = new Audio();
	sound.preload = 'auto';
	// At the end of one, the one after it plays. The last is the end of the tape.
	sound.addEventListener('ended', () => {
		if (!seated) return;
		if (at < list.length - 1) cue(at + 1);
		else playing = false;
	});
	// The cassette's reels turn while it plays (see tapes.ts), and start to as it does.
	sound.addEventListener('playing', () => redraw?.());
	// The play key's light goes as the sound does: it starts, or it stops.
	sound.addEventListener('play', light);
	sound.addEventListener('pause', light);
	return sound;
}

/** Whether the cassette in the player is playing just now, and its reels are to be turning. */
export function turning() {
	return seated && !!sound && !sound.paused && !sound.ended && sound.readyState > 2;
}

function play() {
	playing = true;
	// Refused (a browser that will not play what was not asked for), or cut short by a pause: it
	// is left silent, and the play key asks again.
	player().play().catch(() => {});
}

/** Go to this one of the cassette's episodes, playing it if the player was playing. */
function cue(index: number) {
	at = index;
	const audio = player();
	// Already loading it (see coming): setting it again would throw away what has arrived, and
	// it would start from nothing. Only its place is put back to the beginning.
	if (audio.src === new URL(list[at].audio, location.href).href && !audio.error) {
		if (audio.currentTime) audio.currentTime = 0;
	} else audio.src = list[at].audio;
	show(list[at].title);
	if (playing) play();
}

/**
 * A cassette that carries this feed or this album, if either, is on its way in. This is called as the press that
 * sent it is dealt with, which is the one time a browser lets sound be started: its player is
 * started and stopped at once, so that it may be started again, without a press, when the
 * cassette is in.
 */
export function coming(url: string | undefined, tracks?: Recording[]) {
	feed = url;
	album = tracks;
	list = [];
	if (url) refresh(url);
	const first = carried()[0];
	if (!first) return;
	const audio = player();
	audio.src = first.audio;
	audio.play().catch(() => {});
	audio.pause();
}

/** The cassette that was coming is in, and the door is shut on it: it plays from the first. */
export function inserted() {
	seated = true;
	list = carried();
	light();
	// Its feed has not come yet: it plays when it does (see refresh).
	if (!list.length) return;
	playing = true;
	cue(0);
	light();
}

/**
 * A cassette that carries this album is in the player as the scene is built, and the door is shut
 * on it: this one of its tracks is cued, and it is paused, for the play key to start. Its sound is
 * not fetched until the scene is on a page (see start).
 */
export function loaded(tracks: Recording[], index: number) {
	feed = undefined;
	album = tracks;
	seated = true;
	playing = false;
	list = tracks;
	at = index;
	show(list[at].title);
	light();
}

/** The cassette is on its way out, or there is none. */
export function ejected() {
	seated = false;
	playing = false;
	feed = undefined;
	album = undefined;
	list = [];
	if (sound) {
		sound.pause();
		sound.removeAttribute('src');
		sound.load();
	}
	show('');
	light();
}

/** One of the player's keys was pressed. Without a cassette that has something on it, none does anything. */
export function pressed(key: Key) {
	if (!seated || !list.length) return;
	// It pauses what is sounding, or on its way to. What is silent, for a browser that refused to
	// play it, it plays.
	if (key === 'play') {
		if (sound?.paused === false) {
			playing = false;
			sound.pause();
		} else play();
	} else if (key === 'back' && sound && sound.currentTime > STARTED_S) {
		// The one that is cued has been started: it goes back to its beginning, and its name starts
		// across the display again.
		sound.currentTime = 0;
		show(list[at].title);
	} else cue((at + (key === 'next' ? 1 : list.length - 1)) % list.length);
}

// --- With the scene -----------------------------------------------------------------------------

/** The scene has been put on a page: the feeds are fetched, ahead of a cassette going in. */
export function start(ask: (showing?: Object3D) => boolean) {
	redraw = ask;
	for (const url of feeds.keys()) refresh(url);
	// The cassette that was in the player as the scene was built has what is cued on it fetched
	// now, ahead of the play key. Once it has been, it is left where it was paused.
	if (seated && list.length && !sound?.getAttribute('src')) player().src = list[at].audio;
	running();
}

/** The scene has been taken off its page: the player is paused, and the play key starts it again. */
export function stop() {
	redraw = undefined;
	running();
	playing = false;
	sound?.pause();
}

/** The room's lights are down by this share, and the display with them. */
export function dim(share: number) {
	glow?.color.setScalar(1 - share);
	dimmed = share;
	light();
}
