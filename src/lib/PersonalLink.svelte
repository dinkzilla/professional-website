<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { pause } from '#lib/shelf/pace.ts';
	import { prepareShelf } from '#lib/shelf/ready.ts';
	import { href } from '#lib/sides.ts';

	// A link from the work side to the personal side. Following it drops the whole page like a
	// curtain (see #lib/curtain.ts) to reveal the personal side behind.
	//
	// The shelf there is a 3D scene that takes a while to download and build, so the link starts on
	// it in the background as soon as the browser is idle; by the time anyone clicks, it is
	// normally ready, and the curtain falls from in front of it. The click does not wait for it,
	// though: the curtain falls at once, and the personal page covers any wait itself.

	let { class: className, children }: { class?: string; children: Snippet } = $props();

	$effect(() => {
		const start = () => prepareShelf().catch(() => {});
		if ('requestIdleCallback' in window) {
			const id = requestIdleCallback(start, { timeout: 3000 });
			return () => cancelIdleCallback(id);
		}
		const id = setTimeout(start, 1000);
		return () => clearTimeout(id);
	});

	// The curtain's module is loaded when the link is first hovered, pressed or focused.
	function warm() {
		import('#lib/curtain.ts').then((curtain) => curtain.warm());
	}

	// A phone has no hover to give warning of a tap, and takes most of a second to capture the
	// page, which would all be between the tap and the drop. So there the picture is taken ahead:
	// whenever the link is on screen and the page has stopped moving. A tap then finds it ready
	// (or under way), unless the page has moved since, in which case it is taken again.
	//
	// The page can also change where it stands, with no scroll or resize to say so ("Why Matt?"
	// unfolding, say). Any change to it has the picture forgotten at once, not when the page has
	// settled, so that a tap in between cannot be given the old one; it is taken again after.
	let anchor: HTMLAnchorElement;

	$effect(() => {
		if (!window.matchMedia('(hover: none)').matches) return;
		let seen = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		// The curtain's module, once it has loaded. Until then there is no picture to forget.
		let loaded: typeof import('#lib/curtain.ts') | undefined;
		// The link has left the page: a picture still on its way is not started.
		let gone = false;
		const settle = () => {
			clearTimeout(timer);
			if (!seen || dropping) return;
			timer = setTimeout(async () => {
				const curtain = await import('#lib/curtain.ts');
				if (gone) return;
				loaded = curtain;
				if (!seen || dropping || !curtain.canDrop()) return;
				// The WebGL context as well: it is the other thing a tap would wait for.
				curtain.warm();
				curtain.ahead();
			}, 200);
		};
		const watch = new IntersectionObserver(([entry]) => {
			seen = entry.isIntersecting;
			settle();
		});
		watch.observe(anchor);
		// Taking the picture changes nothing on the page itself (the copy it works on, and the
		// transition's canvas until a drop, are never in the document), so this does not set itself off.
		const changes = new MutationObserver(() => {
			loaded?.forget();
			settle();
		});
		changes.observe(document.body, {
			subtree: true,
			childList: true,
			attributes: true,
			characterData: true,
		});
		window.addEventListener('scroll', settle, { passive: true });
		window.addEventListener('resize', settle);
		return () => {
			gone = true;
			clearTimeout(timer);
			watch.disconnect();
			changes.disconnect();
			// Nothing watches the page for changes from here on, so the picture cannot be trusted
			// (unless it is the one a drop has just taken, which is no longer kept).
			loaded?.forget();
			window.removeEventListener('scroll', settle);
			window.removeEventListener('resize', settle);
		};
	});

	let dropping = false;

	async function drop(event: MouseEvent) {
		// Leave new-tab clicks alone.
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		event.preventDefault();
		if (dropping) return;
		dropping = true;
		// If the scene is still being built, the building waits from here until the curtain has
		// gone (see #lib/shelf/pace.ts): the curtain falls at once, from in front of the picture
		// the personal page shows meanwhile, and is not slowed by work nobody can see.
		const resume = pause();
		const target = (event.currentTarget as HTMLAnchorElement).pathname;
		let fall: (() => Promise<void>) | undefined;
		try {
			const curtain = await import('#lib/curtain.ts');
			if (curtain.canDrop()) fall = await curtain.prepare(event.clientX);
		} catch {
			// No curtain (capture or WebGL failed): just go.
		}
		try {
			await goto(target);
		} catch (error) {
			resume();
			dropping = false;
			throw error;
		}
		if (!fall) resume();
		else {
			// The scene behind is not drawn again until the curtain has gone (see `still` in
			// #lib/shelf/scene.ts). If it is not built yet, it is left alone: it is not on the page.
			let down = false;
			const fallen = fall().then(() => {
				down = true;
				resume();
			});
			prepareShelf()
				.then((shelf) => {
					if (down) return;
					shelf.still(true);
					fallen.then(() => shelf.still(false));
				})
				.catch(() => {});
		}
		dropping = false;
	}
</script>

<a
	bind:this={anchor}
	class={className}
	href={href('personal', '/')}
	onpointerenter={warm}
	onpointerdown={warm}
	onfocus={warm}
	onclick={drop}>{@render children()} →</a
>
