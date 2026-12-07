<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { catalogue } from '#lib/shelf/catalogue.ts';
	import { prepareShelf } from '#lib/shelf/ready.ts';
	import type { Shelf } from '#lib/shelf/scene.ts';
	import { canonical, href } from '#lib/sides.ts';
	import { site } from '#lib/site.ts';

	// The personal side is a shelving unit of objects, one per project, each of which comes forward
	// when picked (see #lib/shelf/scene.ts). For now the objects are grey-box stand-ins. The scene
	// is not part of this page: it is built separately, often before the page is visited (see
	// #lib/shelf/ready.ts), and put here when the page mounts.

	let stage: HTMLElement;
	let probe: HTMLElement;
	let shelf: Shelf | undefined = $state();

	// Which object is picked up lives in the history entry, so Back puts it down.
	const picked = $derived(catalogue.find((entry) => entry.id === page.state.picked));

	function tap(id: string | null) {
		// The tie is the way back to the work side: it is not picked up.
		if (id === 'tie') rollToWork();
		else if (id) pushState('', { picked: id });
		else if (page.state.picked) history.back();
	}

	$effect(() => {
		let gone = false;
		prepareShelf()
			.then((prepared) => {
				if (gone) return;
				prepared.attach(stage, {
					fitHeight: () => probe.clientHeight,
					onLayout: () => {},
					onTap: tap
				});
				shelf = prepared;
				// On the dev server, ?pick=ID in the address picks that object up, for pictures of it held.
				const pick = import.meta.env.DEV && new URLSearchParams(location.search).get('pick');
				if (pick) pushState('', { picked: pick });
				// The roller is loaded now, ahead of a tap on the tie.
				import('#lib/roller.ts').then((roller) => roller.warm());
			})
			.catch(() => {
				// No scene (it failed to load, or there is no WebGL): the page stays empty for now.
			});
		return () => {
			gone = true;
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
		// The roller takes a picture of the page, in which the scene's own canvas would be blank,
		// so a copy of it stands in while the picture is taken.
		const copy = shelf?.snapshot();
		if (copy) shelf?.canvas.after(copy);
		try {
			const roller = await import('#lib/roller.ts');
			if (roller.canRoll()) roll = await roller.prepare();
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
