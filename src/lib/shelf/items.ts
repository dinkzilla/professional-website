// The objects in the room, in the order the scene builds them. Each is built in its own file in
// objects/ (or tie.ts), which also says where it is kept; what the builders share is in parts.ts,
// rack.ts and types.ts. Everything the rest of the scene wants of them is to be had from here.

import { catalogue } from './catalogue.ts';
import { cassettePlacement } from './objects/cassette.ts';
import { flierPlacements, loadFliers } from './objects/fliers.ts';
import { loadGame, mothersheetPlacements } from './objects/mothersheet.ts';
import { loadDominic } from './objects/dominic.ts';
import { loadSharpie } from './objects/sharpie.ts';
import { loadClipping, loadSkull, skullPlacements } from './objects/skull.ts';
import { loadTapes, tapePlacements } from './objects/tapes.ts';
import { loadPlate } from './objects/plate.ts';
import { loadPhotograph, loadTrophyOption, trophyOption, trophyPlacement } from './objects/trophy.ts';
import { build as crystalTrophy } from './objects/trophy-options/crystal.ts';
import { tvPlacement, videoModulePlacement } from './objects/video.ts';
import { tiePlacement } from './tie.ts';
import type { Item, Placement } from './types.ts';

export * from './rack.ts';
export type * from './types.ts';
export { braided, screw } from './parts.ts';

/**
 * Fetch what the objects are printed with: a typeface and pictures. They are drawn on canvases,
 * which use whatever is to hand when they are drawn, so this is to be done before any object is
 * built. Whatever cannot be had is done without.
 */
export async function loadPrinting() {
	await Promise.allSettled([loadGame(), loadClipping(), loadFliers(), loadPlate(), loadTapes(), loadPhotograph(), loadTrophyOption()]);
}

/**
 * Fetch the things that are models and not built here from primitives: the skull, the cat on the
 * floor of the room, and the marker on the amp. This too is to be done before anything is built.
 * One that cannot be had is left as its grey-box stand-in, or, the marker, left out.
 */
export async function loadModels() {
	await Promise.all([loadSkull(), loadDominic(), loadSharpie()]);
}

const placements: Placement[] = [
	tvPlacement,
	videoModulePlacement,
	...skullPlacements,
	// For now the trophy is the crystal one, in place of the cup that trophy.ts builds.
	{ ...trophyPlacement, build: () => trophyOption() ?? crystalTrophy() },
	...tapePlacements,
	...mothersheetPlacements,
	...flierPlacements,
	tiePlacement,
	cassettePlacement
];

export const items: Item[] = placements.map((placement) => ({
	...catalogue.find((entry) => entry.id === placement.id)!,
	...placement
}));
