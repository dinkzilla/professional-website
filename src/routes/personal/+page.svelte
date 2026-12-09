<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { catalogue } from '#lib/shelf/catalogue.ts';
	import { unpaused } from '#lib/shelf/pace.ts';
	import { replay, watch, type Progress } from '#lib/shelf/progress.ts';
	import { prepareShelf } from '#lib/shelf/ready.ts';
	import type { Outline, Shelf } from '#lib/shelf/scene.ts';
	import { canonical, href } from '#lib/sides.ts';
	import { site } from '#lib/site.ts';
	// The room as lines, in a wide window and in a tall one (see scripts/make-still.js). They are
	// in the page itself, so they show as soon as it does.
	import plans from '#lib/assets/still/outline.json';

	// The personal side is a shelving unit of objects, one per project, each of which comes forward
	// when picked (see #lib/shelf/scene.ts). For now the objects are grey-box stand-ins. The scene
	// is not part of this page: it is built separately, often before the page is visited (see
	// #lib/shelf/ready.ts), and put here when the page mounts.
	//
	// Until it is here, the page shows the scene being built, as the code it is: a drawing of the
	// room in lines, with a box for each thing in it, and over that a log of the steps the building
	// takes, each timed (see #lib/shelf/progress.ts). The boxes are dashed until what they stand
	// for is built. The drawing is not the scene as this window frames it (it was made in a window
	// of another size: see scripts/make-still.js), so once the scene is here it is drawn again as
	// this window has it; the scene then comes up inside its boxes, and they go last. When the
	// scene was built before the page was visited (the usual way in from the work side), the
	// building is gone through again, quickly, so that every visit starts the same way. The drawing
	// is in the prerendered page, so it is what a visit straight to this address starts with, and
	// what the curtain falls from in front of when the scene is not ready (see
	// #lib/PersonalLink.svelte). If the scene cannot be had at all, it stays, with the ways on.

	let stage: HTMLElement;
	let probe: HTMLElement;
	let shelf: Shelf | undefined = $state();

	const FADE_MS = 300; // how long the scene takes to come up inside the drawing
	const LINES_MS = 1000; // and how long the drawing's lines take to go, over the scene, after that
	const REPLAY_MS = 400; // how long the building takes to go through again, when it is over
	const ROLLER_WARM_MS = 2500; // how long after the scene is up the roller is made ready
	// 'over' is the drawing left over the scene, to be looked at (see ?wall=lines, below).
	let wall: 'up' | 'fading' | 'over' | 'gone' = $state('up');
	let failed = $state(false);
	// The scene was here and can no longer be drawn (see Host.onLost in scene.ts): there is no
	// getting it back short of loading the page again.
	let lost = false;
	// Counts the tries at getting the scene: a change sets the effect below going again.
	let attempt = $state(0);

	// What the building has got to: the log's lines, and which boxes are no longer dashed.
	// (Or what it had got to, while it is gone through again.)
	let live: Progress = $state({ steps: [], built: [], failed: false });
	let again: Progress | undefined = $state();
	const progress = $derived(again ?? live);
	$effect(() => watch((now) => (live = now)));
	// On the dev server, ?wall=built shows the drawing as it is with everything built.
	let allBuilt = $state(false);
	// The drawing as this window frames the room, once there is a scene to ask.
	let exact: Outline | undefined = $state();
	const drawings = $derived(
		exact ? [{ fit: 'exact', ...exact }] : [{ fit: 'wide', ...plans.wide }, { fit: 'tall', ...plans.tall }]
	);
	// Before anything has been reported (in the prerendered page, that is), the first step is
	// under way: the page's own code is still to come.
	const steps = $derived(progress.steps.length ? progress.steps : [{ call: "import('./scene.ts')" }]);

	/**
	 * The names that go on a drawing's boxes. The room's own lines have none, and things that come
	 * in numbers (flier-1, flier-2) have one between them, on the first, which says how many.
	 */
	function names(shapes: Outline['shapes']) {
		const kind = (id: string) => id.replace(/-\d+$/, '');
		const named = new Set<string>();
		return shapes.flatMap((shape) => {
			const name = kind(shape.id);
			if (shape.id === 'room' || named.has(name)) return [];
			named.add(name);
			const count = shapes.filter((other) => kind(other.id) === name).length;
			return [{ ...shape, name: name === shape.id ? name : `${name}[${count}]` }];
		});
	}

	const took = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`);

	// Which object is picked up lives in the history entry, so Back puts it down.
	const picked = $derived(catalogue.find((entry) => entry.id === page.state.picked));

	function tap(id: string | null) {
		// The tie is the way back to the work side: it is not picked up.
		if (id === 'tie') rollToWork();
		else if (id) pushState('', { picked: id });
		else if (page.state.picked) history.back();
	}

	$effect(() => {
		attempt;
		// On the dev server, ?wall in the address keeps the drawing up, to be looked at; ?wall=built
		// shows it with everything built, and ?wall=fail as it is when there is no scene.
		// ?wall=lines has the scene come, and leaves the drawing's lines over it.
		const keep = import.meta.env.DEV ? new URLSearchParams(location.search).get('wall') : null;
		if (keep !== null && keep !== 'lines') {
			failed = keep === 'fail';
			allBuilt = keep === 'built';
			return;
		}
		let gone = false;
		let fade: ReturnType<typeof setTimeout> | undefined;
		let warming: ReturnType<typeof setTimeout> | undefined;
		let stop: (() => void) | undefined;
		// Whether the drawing has been seen. It has not when the scene was ready before the page was
		// (the usual way in from the work side), and then the building is gone through again first.
		let seen = false;
		const look = requestAnimationFrame(() => requestAnimationFrame(() => (seen = true)));
		/** The scene comes up inside the drawing, as this window has the room, and the drawing goes. */
		const reveal = (prepared: Shelf) => {
			if (gone || lost) return;
			again = undefined;
			exact = prepared.outline();
			wall = 'fading';
			fade = setTimeout(() => (wall = 'gone'), FADE_MS + LINES_MS);
		};
		prepareShelf()
			.then((prepared) => {
				if (gone) return;
				const late = !seen;
				prepared.attach(stage, {
					fitHeight: () => probe.clientHeight,
					// Laid out for a phone just turned: the lines are drawn as it has the room.
					onLayout: () => {
						if (aside !== 'no' && aside !== 'on') queueMicrotask(lineUp);
					},
					onTap: tap,
					onLost: () => {
						// The picture goes back up in front of it, with the ways on.
						clearTimeout(fade);
						clearTimeout(warming);
						lost = true;
						stop?.();
						again = exact = undefined;
						wall = 'up';
						failed = true;
					}
				});
				shelf = prepared;
				if (keep === 'lines') {
					wall = 'over';
					if (!lost) exact = prepared.outline();
				} else if (!late) {
					reveal(prepared);
				} else if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
					// Nothing is gone through where motion is not wanted: the scene is just there.
					if (!lost) wall = 'gone';
				} else if (!lost) {
					// Gone through again from the start, once the curtain that may be falling in front
					// of this page has gone (the building is made to wait for that too: see pace.ts).
					again = { steps: [], built: [], failed: false };
					unpaused().then(() => {
						if (!gone && !lost) stop = replay((now) => (again = now), REPLAY_MS, () => reveal(prepared));
					});
				}
				// On the dev server, ?still in the address has the page hand the drawing over, to be
				// kept for the next visit to start with (see scripts/make-still.js).
				if (import.meta.env.DEV && new URLSearchParams(location.search).has('still')) {
					(window as { outline?: () => Outline }).outline = () => prepared.outline();
				}
				// On the dev server, ?pick=ID in the address picks that object up, for pictures of it held.
				const pick = import.meta.env.DEV && new URLSearchParams(location.search).get('pick');
				if (pick) pushState('', { picked: pick });
				// The roller is loaded ahead of a tap on the tie, and makes its WebGL context, which a
				// tap would otherwise wait seconds for on a phone. Making it holds the page up for as
				// long, though, so it is left until the curtain that may be falling in front of this
				// page (see #lib/PersonalLink.svelte) has had time to go.
				// (Not if the scene was found lost as it was put here: nothing more is asked of a
				// graphics card that has just taken a context away.)
				if (lost) return;
				warming = setTimeout(() => {
					if (!gone) import('#lib/roller.ts').then((roller) => roller.warm());
				}, ROLLER_WARM_MS);
			})
			.catch(() => {
				// No scene (it failed to load, or there is no WebGL).
				if (!gone) failed = true;
			});
		return () => {
			gone = true;
			cancelAnimationFrame(look);
			clearTimeout(fade);
			clearTimeout(warming);
			stop?.();
			wall = 'up';
			again = exact = undefined;
			shelf?.detach();
			shelf = undefined;
		};
	});

	$effect(() => shelf?.pick(picked?.id ?? null));

	// A phone on its side is too short a window for the room: until it is turned upright again,
	// the room is shown in lines, as it is while it is being built. The scene goes on under them,
	// so turning back finds everything as it was. Turned either way, the scene is let turn with the
	// phone first, and laid out for the window it now has; then the lines are drawn as that window
	// has the room. Turned on its side, the lines come over the scene and the dark comes in behind
	// them, the scene's coming the other way round; turned upright, the scene comes up inside them
	// as it does when the page arrives. (While the room is still being built there is no scene to
	// go into lines or come out of them: they are just there, or gone.) A tablet on its side, or a
	// short window on a computer, has room enough for the scene as it is.
	const SIDEWAYS = '(orientation: landscape) and (max-height: 500px) and (hover: none)';
	const LAYOUT_WAIT_MS = 500; // how long the lines wait for the scene's new layout, at most
	const COME_MS = 300; // how long the lines take to come over the scene
	const DIM_MS = 150; // and the dark behind them, after that
	const POP_MS = 75; // and the window that says why, once the dark is in
	// tipping: on its side, the scene still to be laid out for it; dimming: going into lines;
	// turning: upright, the scene still to be laid out for it; fading: coming out of the lines.
	let aside: 'no' | 'tipping' | 'dimming' | 'on' | 'turning' | 'fading' = $state('no');
	// The lines as the scene has the room in this window (none: the drawing made ahead is shown).
	let framed: Outline | undefined = $state();
	let turned: ReturnType<typeof setTimeout> | undefined;

	/** The lines as the scene has the room now, and once they are, the scene goes into or out of them. */
	function lineUp() {
		if (aside === 'no' || aside === 'on' || !shelf || lost) return;
		framed = shelf.outline();
		// Laid out again on the way: drawn again where they are, going on as they were.
		if (aside === 'dimming' || aside === 'fading') return;
		clearTimeout(turned);
		if (aside === 'tipping') {
			aside = 'dimming';
			turned = setTimeout(() => (aside = 'on'), COME_MS + DIM_MS + POP_MS);
		} else {
			aside = 'fading';
			turned = setTimeout(() => {
				aside = 'no';
				framed = undefined;
			}, FADE_MS + LINES_MS);
		}
	}

	$effect(() => {
		const query = matchMedia(SIDEWAYS);
		const change = () => {
			clearTimeout(turned);
			const up = shelf && !lost && wall === 'gone';
			framed = undefined;
			if (query.matches) aside = up ? 'tipping' : 'on';
			else if (up && (aside === 'dimming' || aside === 'on')) aside = 'turning';
			else aside = 'no';
			// Not normally waited out: the scene is laid out for the new window well before.
			if (aside === 'tipping' || aside === 'turning') turned = setTimeout(lineUp, LAYOUT_WAIT_MS);
		};
		untrack(change);
		query.addEventListener('change', change);
		return () => {
			query.removeEventListener('change', change);
			clearTimeout(turned);
		};
	});

	// A tap on the tie paints the work site over this page with a roller (see #lib/roller.ts).
	let rolling = false;
	const work = href('work', '/');

	async function rollToWork() {
		if (rolling) return;
		rolling = true;
		let roll: (() => void) | undefined;
		// The roller wants a picture of the page. The page is the scene's canvas and nothing else to
		// be seen, so a copy of that is the picture, and there is no wait for one. Not so when the
		// way out for a keyboard is showing: then the page is captured, as any other is, and since
		// the scene's own canvas would be blank in that, the copy stands in for it meanwhile.
		// (A scene that is lost has no picture to copy: the page is captured, with the wall on it.)
		const copy = lost ? undefined : shelf?.snapshot();
		const whole = !!document.activeElement?.matches('.way-out:focus-visible');
		if (copy && whole) shelf?.canvas.after(copy);
		try {
			const roller = await import('#lib/roller.ts');
			if (roller.canRoll()) {
				roll = await roller.prepare(
					copy && shelf && !whole
						? { canvas: copy, width: shelf.canvas.clientWidth, height: shelf.canvas.clientHeight }
						: undefined
				);
			}
		} catch {
			// No roller (capture or WebGL failed): just go.
		}
		copy?.remove();
		await goto(work);
		roll?.();
		rolling = false;
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') tap(null);
	}
</script>

<svelte:head>
	<title>Personal | {site.name}</title>
	<link rel="canonical" href={canonical('personal', '/')} />
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<!-- The tie is only in the picture: this is the same way out for a keyboard or a screen reader,
     out of sight until it has the focus. -->
<a
	class="way-out"
	href={work}
	onclick={(event) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		rollToWork();
	}}>Go to the work site →</a
>

<div class="probe" bind:this={probe}></div>
<!-- The scene puts its canvas in here. -->
<div class="stage" bind:this={stage}></div>

{#if wall !== 'gone'}
	<div
		class="wall"
		class:fading={wall === 'fading'}
		class:over={wall === 'over'}
		class:failed
		style:--fade="{FADE_MS}ms"
		style:--lines="{LINES_MS}ms"
	>
		<div class="black"></div>
		{#each drawings as drawing (drawing.fit)}
			<div class="plan {drawing.fit}" aria-hidden="true" style:--ratio={drawing.width / drawing.height}>
				<svg viewBox="0 0 {drawing.width} {drawing.height}" preserveAspectRatio="none">
					{#each drawing.shapes as shape (shape.id)}
						<path d={shape.d} class:room={shape.on === 'room'} class:rack={shape.on === 'rack'} class:built={allBuilt || wall !== 'up' || progress.built.includes(shape.on)} />
					{/each}
				</svg>
				{#each names(drawing.shapes) as shape (shape.id)}
					<span
						class="name"
						class:room={shape.on === 'room'}
						class:rack={shape.on === 'rack'}
						class:built={allBuilt || wall !== 'up' || progress.built.includes(shape.on)}
						style:left="max(0.25rem, {(100 * shape.x) / drawing.width}%)"
						style:top="{(100 * shape.y) / drawing.height}%">{shape.name}</span
					>
				{/each}
			</div>
		{/each}
		<ol class="log" aria-hidden="true">
			<li class="remark">// building the room</li>
			{#each steps as step}
				<li class:going={step.took === undefined && !progress.failed && !failed}>
					<span>{step.call}{step.of ? ` ${step.done}/${step.of}` : ''}</span>
					<span class="took">{step.took === undefined ? '' : took(step.took)}</span>
				</li>
			{/each}
			{#if failed}<li class="remark stopped">// stopped: no scene</li>{/if}
		</ol>
		{#if failed}
			<div class="notice" role="alert">
				<p>
					<button
						type="button"
						onclick={() => {
							if (lost) return location.reload();
							failed = false;
							attempt += 1;
						}}>Try again</button
					>
					<a href={work}>Go to the work site →</a>
				</p>
			</div>
		{:else}
			<p class="unseen" role="status">Loading…</p>
		{/if}
	</div>
{/if}

<!-- A phone on its side (see SIDEWAYS, above). -->
{#if aside !== 'no' && aside !== 'tipping'}
	{@const lines = framed ? { fit: 'exact', ...framed } : { fit: 'wide', ...plans.wide }}
	<div
		class="sideways"
		class:dimming={aside === 'dimming'}
		class:upright={aside === 'turning' || aside === 'fading'}
		class:fading={aside === 'fading'}
		style:--come="{COME_MS}ms"
		style:--dim="{DIM_MS}ms"
		style:--fade="{FADE_MS}ms"
		style:--pop="{POP_MS}ms"
		style:--lines="{LINES_MS}ms"
	>
		<div class="black"></div>
		{#each [lines] as drawing (drawing.fit)}
			<div class="plan {drawing.fit}" aria-hidden="true" style:--ratio={drawing.width / drawing.height}>
				<svg viewBox="0 0 {drawing.width} {drawing.height}" preserveAspectRatio="none">
					{#each drawing.shapes as shape (shape.id)}
						<path d={shape.d} class="built" class:room={shape.on === 'room'} class:rack={shape.on === 'rack'} />
					{/each}
				</svg>
				{#each names(drawing.shapes) as shape (shape.id)}
					<span
						class="name built"
						class:room={shape.on === 'room'}
						class:rack={shape.on === 'rack'}
						style:left="max(0.25rem, {(100 * shape.x) / drawing.width}%)"
						style:top="{(100 * shape.y) / drawing.height}%">{shape.name}</span
					>
				{/each}
			</div>
		{/each}
		<div class="turn" role="alert">
			<p class="bar">orientation.warn</p>
			<div class="body">
				<span class="phone" aria-hidden="true"></span>
				<p>
					<span class="remark">landscape not supported</span>
					<span class="going">please rotate phone</span>
				</p>
			</div>
		</div>
	</div>
{/if}

<!-- Nothing in the scene is text. What is there to be read is here as well, for a screen reader,
     and so is the way to the rest of it, out of sight until it has the focus. -->
{#each catalogue as entry}
	{#if entry.article}
		{@const article = entry.article}
		<article class="unseen">
			<h2>{article.headline}</h2>
			<p>{article.standfirst}</p>
			{#each article.sections as section}
				{#if section.heading}<h3>{section.heading}</h3>{/if}
				{#each section.paragraphs as paragraph}
					<p>{paragraph}</p>
				{/each}
			{/each}
			<p>An excerpt from the {article.source.name}.</p>
		</article>
		<a class="way-out second" href={article.source.href} target="_blank" rel="noopener noreferrer"
			>Read “{article.headline}” at the {article.source.name} →</a
		>
	{/if}
	{#if entry.pad}
		{@const pad = entry.pad}
		<article class="unseen">
			<h2>{pad.title}</h2>
			<p>{pad.tagline}</p>
			<p>{pad.headline}</p>
			<dl>
				{#each pad.points as point}
					<dt>{point.label}</dt>
					<dd>{point.text}</dd>
				{/each}
			</dl>
			<p>{pad.note}</p>
			<p>{pad.call} {pad.site.name}.</p>
			<p>{pad.under}</p>
		</article>
		<a class="way-out third" href={pad.site.href} target="_blank" rel="noopener noreferrer"
			>Go to {pad.site.name} →</a
		>
	{/if}
	{#if entry.inscription}
		{@const plate = entry.inscription}
		<p class="unseen">A trophy. The plate on it reads: {plate.award}, {plate.givenBy}, {plate.year}.</p>
		<a class="way-out fourth" href={plate.about.href} target="_blank" rel="noopener noreferrer"
			>Go to {plate.about.name} →</a
		>
	{/if}
{/each}

<style>
	/* Nothing here scrolls, and no touch is a scroll, pinch or pull-to-refresh: with nothing to
	   scroll against, a phone browser leaves its bars where they are. */
	:global(:root:has(.stage)) {
		height: 100%;
		overflow: hidden;
		touch-action: none;
	}

	/* Measures the viewport as it is with the browser's bars showing; the canvas covers the
	   viewport with them hidden, so a bar that does move overlaps the scene, not resizes it. */
	.probe {
		position: fixed;
		top: 0;
		left: 0;
		width: 0;
		height: 100svh;
		visibility: hidden;
	}

	/* The canvas is the scene's own element, so this rule reaches it as a global inside the
	   stage. */
	.stage :global(canvas) {
		display: block;
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100lvh;
	}

	/* What is shown before the scene: over the canvas, which is drawn under it as it goes. */
	.wall {
		position: fixed;
		z-index: 1;
		top: 0;
		left: 0;
		width: 100%;
		height: 100lvh;
		overflow: hidden;
	}

	.wall,
	.sideways {
		/* Neon, on the dark of a night sky over a city: the things in the room are cyan, the rack
		   is pink and the room itself violet. */
		--night: #05021a;
		--cyan: #05d9e8;
		--pink: #ff2a6d;
		--violet: #a45cff;
		color: #d6f6ff;
		font: 0.6875rem/1.5 ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	}

	/* Behind the drawing, and the first of it to go: the scene comes up inside its own boxes. Only
	   opacity changes, here and in the rest, which a browser can keep moving whatever else it is
	   doing. */
	.black {
		position: absolute;
		inset: 0;
		background: var(--night);
		transition: opacity var(--fade) ease-out;
	}

	/* Nothing under it is to be had until it is going: the scene may be there already. */
	.fading,
	.over {
		pointer-events: none;
	}

	.fading .black,
	.fading .log,
	.fading .name,
	.over .black,
	.over .log {
		opacity: 0;
	}

	/* The room is as large in a drawing as it is in the scene, near enough, which sizes it by the
	   window's height where the window is wide and by its width where it is tall (see
	   scripts/make-still.js): so is the drawing, and what does not fit runs off the edges. */
	.plan {
		position: absolute;
		top: 50%;
		left: 50%;
		aspect-ratio: var(--ratio);
		translate: -50% -50%;
	}

	/* The lines go once the scene is up inside them. An animation, not a transition: the drawing
	   that goes is one put there as the going starts (the room as this window has it), and what
	   has only just been put on a page has nothing to make a transition from. */
	.fading .plan {
		animation: go var(--lines) linear var(--fade) both;
	}

	@keyframes go {
		to {
			opacity: 0;
		}
	}

	/* In a wide window the scene has the rack 0.12 of the window's width left of centre
	   (OFF_CENTRE in scene.ts), and so it is in the drawing, of a window much wider than any is
	   likely to be: the drawing is slid to bring the two together. */
	.wide {
		left: calc(50% + max(0px, 0.12 * (var(--ratio) * 100lvh - 100vw)));
		height: max(100%, 100vw / var(--ratio));
	}

	/* In a tall one the rack is in the middle of the window's height, as it is in the drawing. */
	.tall {
		display: none;
		width: max(100%, 100lvh * var(--ratio));
	}

	@media (orientation: portrait) {
		.wide {
			display: none;
		}

		.tall {
			display: block;
		}
	}

	/* The drawing of the room as this window has it: it is the window's size. */
	.exact {
		inset: 0;
		aspect-ratio: auto;
		translate: none;
	}

	.plan svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	/* Dashed and faint until what it is of has been built, and lit like a tube once it is: the
	   glow is what shows the lines over the scene, where the wall behind them is pale. */
	.plan svg {
		filter: drop-shadow(0 0 3px var(--cyan)) drop-shadow(0 0 1px rgb(5 2 26 / 0.9));
	}

	.plan path {
		fill: none;
		stroke: var(--cyan);
		stroke-width: 1.25px;

		&.rack {
			stroke: var(--pink);
		}

		&.room {
			stroke: var(--violet);
		}

		stroke-dasharray: 2 4;
		vector-effect: non-scaling-stroke;
		opacity: 0.4;

		&.built {
			stroke-dasharray: none;
			opacity: 0.9;
		}
	}

	.name {
		position: absolute;
		translate: 0 -100%;
		padding: 0 0.25em;
		color: var(--pink);
		text-shadow: 0 0 6px var(--pink);
		white-space: nowrap;

		&.rack {
			color: var(--cyan);
			text-shadow: 0 0 6px var(--cyan);
		}

		&.room {
			color: var(--violet);
			text-shadow: 0 0 6px var(--violet);
		}

		opacity: 0.4;
		transition: opacity 150ms;

		&.built {
			opacity: 1;
		}
	}

	/* The log: a line to a step, with how long it took once it is over. It is in the bottom corner
	   of a wide window, where there is only floor behind it, and at the top of a tall one, whose
	   bottom a phone's bars may be over. */
	.log {
		position: absolute;
		bottom: max(1rem, env(safe-area-inset-bottom));
		left: max(1rem, env(safe-area-inset-left));
		display: grid;
		grid-template-columns: auto auto;
		column-gap: 2em;
		margin: 0;
		padding: 0.5em 0.75em;
		background: rgb(5 2 26 / 0.85);
		font-size: 0.75rem;
		list-style: none;
		transition: opacity 150ms;

		& li {
			display: contents;
			color: rgb(5 217 232 / 0.7);
		}

		& .took {
			text-align: right;
		}

		& .remark {
			display: block;
			grid-column: 1 / -1;
			color: var(--violet);
		}

		& .stopped {
			color: var(--pink);
		}

		/* The step that is under way, with a cursor where its time will go. */
		& .going {
			color: var(--pink);
			text-shadow: 0 0 6px var(--pink);
		}

		& .going .took::after {
			content: '▍';
			color: var(--cyan);
			animation: blink 1s steps(2, jump-none) infinite;
		}
	}

	@media (orientation: portrait) {
		.log {
			top: max(1rem, env(safe-area-inset-top));
			bottom: auto;
		}
	}

	@keyframes blink {
		to {
			opacity: 0;
		}
	}

	/* Still where motion is not wanted. */
	@media (prefers-reduced-motion: reduce) {
		.log .going .took::after {
			animation: none;
		}
	}

	.notice {
		position: absolute;
		top: 50%;
		left: 50%;
		width: min(24rem, 100% - 3rem);
		translate: -50% -50%;
		text-shadow: 0 0 0.5em #000, 0 0 0.15em #000;
		font: 1.0625rem/1.5 system-ui, sans-serif;
		text-align: center;
		pointer-events: auto;

		& p {
			margin: 0 0 0.75rem;
		}

		& button,
		& a {
			margin: 0 0.5rem;
			padding: 0;
			color: inherit;
			background: none;
			border: 0;
			font: inherit;
			text-decoration: underline;
			text-underline-offset: 0.2em;
			cursor: pointer;
		}
	}

	/* Over everything, the wall included: a phone may be turned while the room is still being
	   built. Turned upright, it goes as the wall does (see .fading, above). */
	.sideways {
		position: fixed;
		z-index: 3;
		top: 0;
		left: 0;
		width: 100%;
		height: 100lvh;
		overflow: hidden;
	}

	/* A window come up in the middle of what can be seen of the screen: the overlay is the height
	   of the window with the browser's bars hidden, and they are showing. */
	.turn {
		position: absolute;
		top: 50svh;
		left: 50%;
		translate: -50% -50%;
		background: rgb(5 2 26 / 0.94);
		border: 1px solid var(--pink);
		box-shadow:
			0 0 12px rgb(255 42 109 / 0.6),
			inset 0 0 12px rgb(255 42 109 / 0.15);
		font-size: 0.875rem;
		white-space: nowrap;
		transition: opacity 150ms;

		.upright & {
			opacity: 0;
		}

		& p {
			margin: 0;
		}

		& .bar {
			padding: 0.15em 0.75em;
			color: var(--night);
			background: var(--pink);
			font-size: 0.75rem;
		}

		& .body {
			display: flex;
			align-items: center;
			gap: 1.25em;
			padding: 1em 1.5em 1.1em 1.25em;
		}

		& .body p {
			display: flex;
			flex-direction: column;
			gap: 0.25em;
		}

		& .remark {
			color: var(--violet);
		}

		& .going {
			color: var(--pink);
			text-shadow: 0 0 6px var(--pink);
		}

		& .going::after {
			content: '▍';
			color: var(--cyan);
			animation: blink 1s steps(2, jump-none) infinite;
		}
	}

	/* Turned on its side, the scene's coming the other way round: the lines come over it, then the
	   dark behind them, then the window. Animations, since all of it has only just been put on the
	   page (see .fading .plan). */
	.dimming {
		& .plan {
			animation: come var(--come) linear both;
		}

		& .black {
			animation: come var(--dim) ease-in var(--come) both;
		}

		& .turn {
			animation: come var(--pop) linear calc(var(--come) + var(--dim)) both;
		}
	}

	@keyframes come {
		from {
			opacity: 0;
		}
	}

	/* A phone in lines, turned from on its side to upright, over and over. */
	.phone {
		flex: none;
		width: 1.25rem;
		height: 2.1rem;
		border: 1.5px solid var(--cyan);
		border-radius: 0.25rem;
		box-shadow:
			0 0 6px var(--cyan),
			inset 0 0 4px rgb(5 217 232 / 0.4);
		animation: upright 2.4s ease-in-out infinite;
	}

	@keyframes upright {
		0%,
		25% {
			rotate: -90deg;
		}

		60%,
		100% {
			rotate: 0deg;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.turn .going::after,
		.phone {
			animation: none;
		}
	}

	.unseen {
		position: fixed;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.way-out {
		position: fixed;
		z-index: 2;
		top: 0.75rem;
		/* Clear of a phone's notch, held on its side. */
		left: max(0.75rem, env(safe-area-inset-left));
		padding: 0.5rem 0.75rem;
		color: #f0c040;
		background: rgb(18 17 16 / 0.92);
		border: 1px solid #3a352f;
		font: 1rem/1.5 system-ui, sans-serif;

		&:not(:focus-visible) {
			width: 1px;
			height: 1px;
			padding: 0;
			overflow: hidden;
			clip-path: inset(50%);
			border: 0;
			white-space: nowrap;
		}
	}

	/* Under the first, when both could show. */
	.second {
		top: 3.75rem;
	}

	.third {
		top: 6.75rem;
	}

	.fourth {
		top: 9.75rem;
	}
</style>
