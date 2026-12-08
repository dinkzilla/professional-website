// Makes the drawing of the personal side's room that its page shows while the scene itself is
// built (see src/routes/personal/+page.svelte): the room in lines, with a box for each thing in it.
//
//   npm run still
//
// Run it whenever the room has changed in what is where: after the fliers on the board have (the
// update-shows skill does), or when something in it is added, moved or remodelled.
//
// There are two, one for a window that is wider than it is tall and one for the other kind,
// since the room is framed quite differently in each. Neither can match the scene as any one
// window frames it; the page draws it again, as its own window has it, once it has a scene to
// ask. Both are saved in src/lib/assets/still/outline.json. The scene itself says where the lines
// go (see `outline` in src/lib/shelf/scene.ts): the page hands that over when it is asked for
// with ?still, on the dev server.
//
// The scene sizes the room by the window's height where the window is wide, and shows more or
// less of the wall either side; where it is tall, by its width, with more or less below. So the
// wide drawing is made far wider than a window is likely to be, and the tall one taller, and the
// page fits each by its other measure and lets the rest run off the edges.
//
// The drawings are of the dev server's page: the one that is running at localhost:5173 if there
// is one (or at --base), and otherwise one started here for the length of the run. They are
// made by a headless Chrome drawing the room on the CPU, which wants a lot of memory, so on
// Linux each runs as a systemd unit with a cap on it, one at a time, and is stopped as a whole
// when its drawing is made. CHROME names the browser to use, if it is not google-chrome.
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = [
	{ name: 'wide', width: 2080, height: 800 },
	{ name: 'tall', width: 430, height: 1000 }
];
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

/** What `ask` comes to on the page at `url`, in a window this size, once `ready` holds there. */
async function shoot(url, width, height, ready, ask) {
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
		// What went wrong on the page, if anything did: said if the scene never comes up.
		const wrong = [];
		socket.onmessage = (message) => {
			const reply = JSON.parse(message.data);
			if (reply.method === 'Runtime.exceptionThrown') {
				const thrown = reply.params.exceptionDetails;
				wrong.push(thrown.exception?.description ?? thrown.text);
			}
			if (reply.method === 'Runtime.consoleAPICalled' && reply.params.type === 'error') {
				wrong.push(reply.params.args.map((arg) => arg.description ?? arg.value).join(' '));
			}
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
		await send('Runtime.enable');
		await send('Page.navigate', { url });
		let up = false;
		for (let i = 0; i < READY_S * 4 && !up; i++) {
			await Promise.race([sleep(250), chrome.failed]);
			const answer = await send('Runtime.evaluate', { expression: `!!(${ready})`, returnByValue: true });
			up = answer.result?.value === true;
		}
		if (!up) throw new Error([`the scene did not come up at ${url}`, ...wrong].join('\n'));
		await sleep(SETTLE_MS);
		const answer = await send('Runtime.evaluate', { expression: ask, returnByValue: true });
		if (answer.result?.value === undefined) throw new Error(`the page at ${url} had no answer`);
		return answer.result.value;
	} finally {
		await chrome.stop();
	}
}

const stop = await serve();
try {
	await mkdir(out, { recursive: true });
	const outlines = {};
	for (const shot of SHOTS) {
		outlines[shot.name] = await shoot(
			`${base}/personal/?still`,
			shot.width,
			shot.height,
			// The scene's canvas is on the page, and what covered it while it loaded has gone.
			`document.querySelector('.stage canvas') && !document.querySelector('.wall') && window.outline`,
			`window.outline()`
		);
		console.log(`${shot.name}: ${outlines[shot.name].shapes.length} shapes`);
	}
	const file = path.join(out, 'outline.json');
	// A shape to a line, which keeps what changed easy to see.
	const drawn = Object.entries(outlines).map(
		([name, { shapes, ...size }]) =>
			`\t${JSON.stringify(name)}: ${JSON.stringify(size).slice(0, -1)},"shapes":[\n${shapes.map((shape) => `\t\t${JSON.stringify(shape)}`).join(',\n')}\n\t]}`
	);
	await writeFile(file, `{\n${drawn.join(',\n')}\n}\n`);
	console.log(path.relative(root, file));
} finally {
	await stop();
}
