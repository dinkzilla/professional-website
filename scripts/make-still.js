// Takes the pictures of the personal side's room that its page shows, blurred, while the scene
// itself loads (see src/routes/personal/+page.svelte):
//
//   npm run still
//
// Run it whenever the room has changed to look at: after the fliers on the board have (the
// update-shows skill does), or when something in it is added, moved or remodelled.
//
// There are two, one for a window that is wider than it is tall and one for the other kind,
// since the room is framed quite differently in each. Neither can match the scene as any one
// window frames it, which is why they are blurred: small, soft, and saved in
// src/lib/assets/still, each at two strengths of blur (the page goes between them). They are
// taken with the room's screens off (?still on the dev server), because what is on those is
// never the same twice.
//
// The scene sizes the room by the window's height where the window is wide, and shows more or
// less of the wall either side; where it is tall, by its width, with more or less below. So the
// wide picture is taken far wider than a window is likely to be, and the tall one taller, and the
// page fits each by its other measure and lets the rest run off the edges.
//
// The pictures are of the dev server's page: the one that is running at localhost:5173 if there
// is one (or at --base), and otherwise one started here for the length of the run. They are
// taken by a headless Chrome drawing the room on the CPU, which wants a lot of memory, so on
// Linux each runs as a systemd unit with a cap on it, one at a time, and is stopped as a whole
// when its picture is taken. CHROME names the browser to use, if it is not google-chrome.
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// `saved` is the saved picture's width; `across` is the measure the page fits it by, as saved.
const SHOTS = [
	{ name: 'wide', width: 2080, height: 800, saved: 520, across: 200 },
	{ name: 'tall', width: 430, height: 1000, saved: 200, across: 200 }
];
// How soft a saved picture is, nearer focus and far from it: the blur's radius, as a share of
// the measure the page fits it by, so that both pictures are as soft as each other on a screen.
const SOFT = { '': 0.022, '-far': 0.045 };
const QUALITY = 60;
const PORT = 9333; // Chrome's, for being told what to do
const UNIT = 'personal-still';
const READY_S = 120; // how long the scene may take to come up
const SETTLE_MS = 2000; // and to come to rest once it has

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'src/lib/assets/still');
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const args = process.argv.slice(2);
const given = args.indexOf('--base');
let base = given < 0 ? 'http://localhost:5173' : args[given + 1];

/** The dev server: the one that is running, or one of our own. Returns what stops ours. */
async function serve() {
	try {
		await fetch(base, { signal: AbortSignal.timeout(3000) });
		return async () => {};
	} catch {
		if (given >= 0) throw new Error(`nothing is serving ${base}`);
	}
	const { createServer } = await import('vite');
	const server = await createServer({ root, server: { port: 5199 }, logLevel: 'warn' });
	await server.listen();
	base = server.resolvedUrls.local[0].replace(/\/$/, '');
	return () => server.close();
}

const capped = process.platform === 'linux' && spawnSync('systemd-run', ['--version']).status === 0;

/** Start a headless Chrome with a window this size. Returns what stops it, and all it started. */
async function browse(width, height) {
	const profile = await mkdtemp(path.join(tmpdir(), 'still-'));
	const chrome = process.env.CHROME ?? 'google-chrome';
	const flags = [
		'--headless=new',
		`--remote-debugging-port=${PORT}`,
		`--user-data-dir=${profile}`,
		'--use-gl=angle',
		'--use-angle=swiftshader',
		'--enable-unsafe-swiftshader',
		'--hide-scrollbars',
		'--no-first-run',
		`--window-size=${width},${height}`,
		'about:blank'
	];
	const limits = ['MemoryMax=3G', 'MemorySwapMax=0', 'CPUQuota=600%', 'RuntimeMaxSec=240'];
	const child = capped
		? spawn(
				'systemd-run',
				['--user', '--wait', '--collect', '--quiet', `--unit=${UNIT}`, ...limits.flatMap((limit) => ['-p', limit]), '-E', `PATH=${process.env.PATH}`, chrome, ...flags],
				{ stdio: 'ignore' }
			)
		: spawn(chrome, flags, { stdio: 'ignore' });
	const failed = new Promise((_, fail) => {
		child.on('error', (error) => fail(new Error(`could not start ${chrome}: ${error.message}`)));
		child.on('exit', (code) => fail(new Error(`Chrome stopped early (${code}): out of memory, or another run is going`)));
	});
	failed.catch(() => {});
	return {
		failed,
		async stop() {
			child.removeAllListeners('exit');
			if (capped) spawnSync('systemctl', ['--user', 'stop', UNIT]);
			else child.kill('SIGKILL');
			await sleep(300);
			await rm(profile, { recursive: true, force: true }).catch(() => {});
		}
	};
}

/** A picture (PNG) of `url` in a window this size, taken once `ready` holds on the page. */
async function shoot(url, width, height, ready) {
	const chrome = await browse(width, height);
	try {
		let target;
		for (let i = 0; i < 75 && !target; i++) {
			await Promise.race([sleep(200), chrome.failed]);
			try {
				const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
				target = pages.find((page) => page.type === 'page');
			} catch {
				// Not up yet.
			}
		}
		if (!target) throw new Error('Chrome did not come up');
		const socket = new WebSocket(target.webSocketDebuggerUrl);
		await new Promise((opened, fail) => {
			socket.onopen = opened;
			socket.onerror = () => fail(new Error('could not reach Chrome'));
		});
		let last = 0;
		const waiting = new Map();
		socket.onmessage = (message) => {
			const reply = JSON.parse(message.data);
			waiting.get(reply.id)?.(reply.result ?? {});
			waiting.delete(reply.id);
		};
		const send = (method, params = {}) =>
			Promise.race([
				new Promise((answered) => {
					waiting.set(++last, answered);
					socket.send(JSON.stringify({ id: last, method, params }));
				}),
				chrome.failed
			]);
		await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
		await send('Page.navigate', { url });
		let up = false;
		for (let i = 0; i < READY_S * 4 && !up; i++) {
			await Promise.race([sleep(250), chrome.failed]);
			const answer = await send('Runtime.evaluate', { expression: `!!(${ready})`, returnByValue: true });
			up = answer.result?.value === true;
		}
		if (!up) throw new Error(`the scene did not come up at ${url}`);
		await sleep(SETTLE_MS);
		const { data } = await send('Page.captureScreenshot', { format: 'png' });
		return Buffer.from(data, 'base64');
	} finally {
		await chrome.stop();
	}
}

const stop = await serve();
try {
	await mkdir(out, { recursive: true });
	for (const shot of SHOTS) {
		const picture = await shoot(
			`${base}/personal/?still`,
			shot.width,
			shot.height,
			// The scene's canvas is on the page, and what covered it while it loaded has gone.
			`document.querySelector('.stage canvas') && !document.querySelector('.wall')`
		);
		for (const [suffix, soft] of Object.entries(SOFT)) {
			const file = path.join(out, `${shot.name}${suffix}.webp`);
			const { size } = await sharp(picture)
				.resize({ width: shot.saved })
				.blur(shot.across * soft)
				.webp({ quality: QUALITY })
				.toFile(file);
			console.log(`${path.relative(root, file)}: ${size} bytes`);
		}
	}
} finally {
	await stop();
}
