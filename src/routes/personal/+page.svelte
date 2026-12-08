<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { catalogue } from '#lib/shelf/catalogue.ts';
	import { prepareShelf } from '#lib/shelf/ready.ts';
	import type { Shelf } from '#lib/shelf/scene.ts';
	import { canonical, href } from '#lib/sides.ts';
	import { site } from '#lib/site.ts';
	// Pictures of the room, small and blurred (see scripts/make-still.js), as data: they are in
	// the page itself, so they show as soon as it does.
	import tallFar from '#lib/assets/still/tall-far.webp?inline';
	import tall from '#lib/assets/still/tall.webp?inline';
	import wideFar from '#lib/assets/still/wide-far.webp?inline';
	import wide from '#lib/assets/still/wide.webp?inline';

	// The personal side is a shelving unit of objects, one per project, each of which comes forward
	// when picked (see #lib/shelf/scene.ts). For now the objects are grey-box stand-ins. The scene
	// is not part of this page: it is built separately, often before the page is visited (see
	// #lib/shelf/ready.ts), and put here when the page mounts.
	//
	// Until it is here, the page shows a picture of the room, too blurred to make anything out, and
	// going in and out of focus as a camera does that is hunting for it; the scene then fades in
	// over that, as the focus found. The picture is not the scene as this window frames it (it
	// was taken in a window of another size: see scripts/make-still.js), which is why it is
	// blurred. It is in the prerendered page, so it is what a visit straight to this address
	// starts with, and what the curtain falls from in front of when the scene is not ready (see
	// #lib/PersonalLink.svelte). If the scene cannot be had at all, it stays, with the ways on.

	let stage: HTMLElement;
	let probe: HTMLElement;
	let shelf: Shelf | undefined = $state();

	const FADE_MS = 450; // how long the scene takes to come up through the picture
	const ROLLER_WARM_MS = 2500; // how long after the scene is up the roller is made ready
	let wall: 'up' | 'fading' | 'gone' = $state('up');
	let failed = $state(false);
	// The scene was here and can no longer be drawn (see Host.onLost in scene.ts): there is no
	// getting it back short of loading the page again.
	let lost = false;
	// Counts the tries at getting the scene: a change sets the effect below going again.
	let attempt = $state(0);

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
		// On the dev server, ?wall in the address keeps the picture up, to be looked at, and
		// ?wall=fail shows it as it is when there is no scene.
		const keep = import.meta.env.DEV ? new URLSearchParams(location.search).get('wall') : null;
		if (keep !== null) {
			failed = keep === 'fail';
			return;
		}
		let gone = false;
		let fade: ReturnType<typeof setTimeout> | undefined;
		let warming: ReturnType<typeof setTimeout> | undefined;
		// Whether the picture has been seen. It has not when the scene was ready before the page was
		// (the usual way in from the work side), and then there is nothing to fade from.
		let seen = false;
		const look = requestAnimationFrame(() => requestAnimationFrame(() => (seen = true)));
		prepareShelf()
			.then((prepared) => {
				if (gone) return;
				// On the dev server, ?still in the address has the room drawn with its screens off, for
				// the pictures of it that are shown while it loads (see scripts/make-still.js).
				if (import.meta.env.DEV && new URLSearchParams(location.search).has('still')) prepared.screens(false);
				if (seen) {
					wall = 'fading';
					fade = setTimeout(() => (wall = 'gone'), FADE_MS);
				} else {
					wall = 'gone';
				}
				prepared.attach(stage, {
					fitHeight: () => probe.clientHeight,
					onLayout: () => {},
					onTap: tap,
					onLost: () => {
						// The picture goes back up in front of it, with the ways on.
						clearTimeout(fade);
						clearTimeout(warming);
						lost = true;
						wall = 'up';
						failed = true;
					}
				});
				shelf = prepared;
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
			wall = 'up';
			shelf?.detach();
			shelf = undefined;
		};
	});

	$effect(() => shelf?.pick(picked?.id ?? null));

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
	<div class="wall" class:fading={wall === 'fading'} class:failed style:--fade="{FADE_MS}ms">
		<div class="blur" aria-hidden="true">
			<img class="wide" src={wideFar} alt="" />
			<img class="wide near" src={wide} alt="" />
			<img class="tall" src={tallFar} alt="" />
			<img class="tall near" src={tall} alt="" />
		</div>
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
	{#if entry.manual}
		{@const manual = entry.manual}
		<article class="unseen">
			<h2>{manual.title}: {manual.kind}</h2>
			<p>{manual.tagline}</p>
			{#each manual.pages as part}
				<h3>{part.section}: {part.headline}</h3>
				{#each part.blocks as block}
					{#if block.kind === 'text'}
						<p>{block.text}</p>
					{:else if block.kind === 'figure'}
						<p>Picture: {block.figure.caption}.</p>
					{:else if block.kind === 'pair'}
						{#each block.figures as figure}<p>Picture: {figure.caption}.</p>{/each}
					{:else if block.kind === 'steps'}
						<ol>
							{#each block.steps as step}<li>{step.label}. {step.text}</li>{/each}
						</ol>
					{:else if block.kind === 'note'}
						<p>{block.note.label}: {block.note.text}</p>
					{:else if block.kind === 'call'}
						<p>{block.over} {manual.site.name}. {block.under}</p>
					{:else}
						{@const points = block.kind === 'rows' ? block.rows : block.kind === 'columns' ? block.columns : block.list}
						<dl>
							{#each points as point}
								<dt>{point.label}</dt>
								<dd>{point.text}</dd>
							{/each}
						</dl>
					{/if}
				{/each}
			{/each}
		</article>
		<a class="way-out third" href={manual.site.href} target="_blank" rel="noopener noreferrer"
			>Go to {manual.site.name} →</a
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

	/* What is shown before the scene: over the canvas, which is drawn under it as it fades. */
	.wall {
		position: fixed;
		z-index: 1;
		top: 0;
		left: 0;
		width: 100%;
		height: 100lvh;
		overflow: hidden;
		pointer-events: none;
		background: #000;
		transition: opacity var(--fade) ease-out;
		&.fading {
			opacity: 0;
		}
	}

	/* The picture, twice: far out of focus, and over that nearer to it, which comes and goes. Only
	   opacity and size change, which a browser can keep moving while the scene is being built. */
	.blur {
		position: absolute;
		inset: 0;
		animation: breathe 5.2s ease-in-out infinite alternate;
	}

	/* The room is as large in the picture as it is in the scene, near enough, which sizes it by
	   the window's height where the window is wide and by its width where it is tall (see
	   scripts/make-still.js): so is the picture, and what does not fit runs off the edges. */
	.blur img {
		position: absolute;
		top: 0;
		max-width: none;
		object-fit: cover;
	}

	/* In a wide window the scene has the rack 0.12 of the window's width left of centre
	   (OFF_CENTRE in scene.ts), and so it is in the picture, of a window 2.6 times as wide as high:
	   the picture is slid to bring the two together. */
	.blur .wide {
		left: calc(50% + max(0px, 0.12 * (260lvh - 100vw)));
		height: 100%;
		min-width: 100%;
		translate: -50% 0;
	}

	/* In a tall one the rack is in the middle of the window's height, as it is in the picture. */
	.blur .tall {
		top: 50%;
		left: 0;
		width: 100%;
		min-height: 100%;
		translate: 0 -50%;
		display: none;
	}

	@media (orientation: portrait) {
		.blur .wide {
			display: none;
		}

		.blur .tall {
			display: block;
		}
	}

	.blur .near {
		opacity: 0.4;
		animation: hunt 2.6s ease-in-out infinite alternate;
	}

	@keyframes hunt {
		from {
			opacity: 0;
		}
		to {
			opacity: 0.85;
		}
	}

	@keyframes breathe {
		from {
			scale: 1;
		}
		to {
			scale: 1.012;
		}
	}

	/* Still where motion is not wanted, and when there is nothing to wait for. */
	@media (prefers-reduced-motion: reduce) {
		.blur,
		.blur .near {
			animation: none;
		}
	}

	.failed .blur,
	.failed .blur .near {
		animation: none;
	}

	.notice {
		position: absolute;
		top: 50%;
		left: 50%;
		width: min(24rem, 100% - 3rem);
		translate: -50% -50%;
		color: #efe9de;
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
		left: 0.75rem;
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
