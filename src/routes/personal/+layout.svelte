<script lang="ts">
	import '#lib/styles/personal.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// The scene runs right to the edges of the screen. Without this, a phone with a notch, held on
	// its side, keeps the page out from beside the notch and shows black bars there. Only on this
	// side: the work side's text is not kept clear of a notch.
	$effect(() => {
		const meta = document.querySelector('meta[name="viewport"]');
		if (!meta) return;
		const was = meta.getAttribute('content') ?? '';
		meta.setAttribute('content', `${was}, viewport-fit=cover`);
		return () => meta.setAttribute('content', was);
	});
</script>

<!-- personal.css only applies inside (and while the page contains) .side-personal -->
<main class="side-personal">
	{@render children()}
</main>
