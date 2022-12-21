#!/usr/bin/env node
/**
 * Browser smoke test for the production build.
 *
 * Usage:
 *   npm run build
 *   npm run smoke
 *
 * Serves dist/ locally and drives a headless Chrome/Chromium-based browser
 * through the dashboard: load, KPI cards, default comparison chart, metric
 * change, adding a country, aligned mode, log scale, reset, ranking chart,
 * stats table, tooltip, mobile overflow and console/page errors.
 *
 * Set CHROME_PATH to point at a specific browser binary. If no supported
 * browser is found the test prints a skip message and exits 0.
 */
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
};

function findInDir(dir, names, depth = 0) {
    if (depth > 5 || !existsSync(dir)) {
        return null;
    }
    let entries;
    try {
        entries = readdirSync(dir);
    } catch (error) {
        return null;
    }
    for (const entry of entries) {
        if (names.has(entry)) {
            return join(dir, entry);
        }
    }
    for (const entry of entries) {
        const full = join(dir, entry);
        try {
            if (statSync(full).isDirectory()) {
                const found = findInDir(full, names, depth + 1);
                if (found) {
                    return found;
                }
            }
        } catch (error) {
            // Ignore unreadable entries and keep looking.
        }
    }
    return null;
}

function findBrowser() {
    const candidates = [
        process.env.CHROME_PATH,
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ].filter(Boolean);
    for (const candidate of candidates) {
        if (existsSync(candidate)) {
            return candidate;
        }
    }
    const caches = [
        process.env.PLAYWRIGHT_BROWSERS_PATH,
        join(process.env.HOME || '', 'Library/Caches/ms-playwright'),
        join(process.env.HOME || '', '.cache', 'ms-playwright'),
    ].filter(Boolean);
    const names = new Set(['chrome-headless-shell', 'headless_shell', 'chrome']);
    for (const cache of caches) {
        const found = findInDir(cache, names);
        if (found) {
            return found;
        }
    }
    return null;
}

function getFreePort() {
    return new Promise((resolvePort, rejectPort) => {
        const server = net.createServer();
        server.once('error', rejectPort);
        server.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            server.close(() => resolvePort(port));
        });
    });
}

function startStaticServer(port) {
    const server = http.createServer(async (req, res) => {
        try {
            let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
            if (pathname.endsWith('/')) {
                pathname += 'index.html';
            }
            const file = normalize(join(DIST, pathname));
            if (!file.startsWith(DIST) || !existsSync(file)) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }
            const body = await readFile(file);
            res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch (error) {
            res.writeHead(500);
            res.end('Server error');
        }
    });
    return new Promise((resolveServer, rejectServer) => {
        server.once('error', rejectServer);
        server.listen(port, '127.0.0.1', () => resolveServer(server));
    });
}

async function connectToBrowser(port) {
    for (let attempt = 0; attempt < 80; attempt += 1) {
        try {
            const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
            const page = targets.find((target) => target.type === 'page');
            if (page) {
                const ws = new WebSocket(page.webSocketDebuggerUrl);
                await new Promise((resolveOpen, rejectOpen) => {
                    ws.addEventListener('open', resolveOpen, { once: true });
                    ws.addEventListener('error', rejectOpen, { once: true });
                });
                return ws;
            }
        } catch (error) {
            // Browser is still starting.
        }
        await sleep(150);
    }
    throw new Error('Timed out waiting for the browser debugging endpoint.');
}

async function waitFor(check, label, timeout = 15000) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
        try {
            if (await check()) {
                return;
            }
        } catch (error) {
            // Page may still be updating.
        }
        await sleep(100);
    }
    throw new Error(`Timed out waiting for ${label}`);
}

async function run() {
    if (!existsSync(join(DIST, 'index.html'))) {
        console.error('dist/index.html was not found. Run "npm run build" before "npm run smoke".');
        return 1;
    }
    const browserPath = findBrowser();
    if (!browserPath) {
        console.log('No Chrome/Chromium-based browser found; skipping browser smoke test.');
        return 0;
    }

    const appPort = await getFreePort();
    const debugPort = await getFreePort();
    const server = await startStaticServer(appPort);
    const profile = await mkdtemp(join(os.tmpdir(), 'covid-dashboard-smoke-'));
    const browser = spawn(browserPath, [
        `--remote-debugging-port=${debugPort}`,
        '--headless',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--window-size=1280,900',
        `--user-data-dir=${profile}`,
        'about:blank',
    ], { stdio: 'ignore' });

    const pageErrors = [];
    const consoleErrors = [];
    const checks = [];
    let ws;
    try {
        ws = await connectToBrowser(debugPort);
        let nextId = 1;
        const pending = new Map();
        ws.addEventListener('message', (event) => {
            const message = JSON.parse(event.data);
            if (message.id && pending.has(message.id)) {
                const { resolveCall, rejectCall } = pending.get(message.id);
                pending.delete(message.id);
                if (message.error) {
                    rejectCall(new Error(JSON.stringify(message.error)));
                } else {
                    resolveCall(message.result);
                }
                return;
            }
            if (message.method === 'Runtime.exceptionThrown') {
                const details = message.params.exceptionDetails;
                pageErrors.push(details.exception?.description || details.text || 'Unknown exception');
            }
            if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
                consoleErrors.push(message.params.args.map((arg) => arg.value || arg.description || arg.type).join(' '));
            }
        });
        const send = (method, params = {}) => new Promise((resolveCall, rejectCall) => {
            const id = nextId++;
            pending.set(id, { resolveCall, rejectCall });
            ws.send(JSON.stringify({ id, method, params }));
        });
        const evaluate = async (expression) => {
            const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
            if (result.exceptionDetails) {
                throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
            }
            return result.result.value;
        };
        const check = (name, condition, detail = '') => {
            checks.push({ name, ok: Boolean(condition), detail });
            console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
        };

        await send('Page.enable');
        await send('Runtime.enable');
        await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await send('Page.navigate', { url: `http://127.0.0.1:${appPort}/` });
        await waitFor(async () => (await evaluate('document.querySelector("#app")?.dataset.status || ""')) === 'ready', 'dashboard ready', 20000);
        await sleep(400);

        const asOf = await evaluate('document.querySelector("[data-as-of]")?.textContent || ""');
        check('dashboard loads snapshot and shows as-of date', /Oct 21, 2020/.test(asOf), asOf.trim());
        const kpiCount = await evaluate('document.querySelectorAll("[data-kpi]").length');
        check('KPI cards render', kpiCount >= 5, `${kpiCount} cards`);
        const defaultSeries = await evaluate('document.querySelectorAll("#line-chart [data-series-code]").length');
        const defaultCodes = await evaluate('Array.from(document.querySelectorAll("#line-chart [data-series-code]")).map((n) => n.getAttribute("data-series-code")).join(",")');
        check('default comparison shows USA, IND and ITA lines', defaultSeries === 3 && defaultCodes === 'USA,IND,ITA', defaultCodes);
        check('chart SVG is present and labelled', await evaluate('Boolean(document.querySelector("#line-chart svg.line-chart__svg[role=\\"img\\"]"))'));

        // Metric change
        await evaluate('(() => { const s = document.querySelector("#metric-select"); s.value = "total_deaths"; s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()');
        await waitFor(async () => /cumulative confirmed deaths/i.test(await evaluate('document.querySelector("#metric-description")?.textContent || ""')), 'metric change');
        check('changing metric updates chart description', true);

        // Add a country
        const addedCode = await evaluate('(() => { const s = document.querySelector("#country-select"); const opt = Array.from(s.options).find((o) => o.value === "GBR") || Array.from(s.options).find((o) => o.value); s.value = opt.value; s.dispatchEvent(new Event("change", { bubbles: true })); return opt.value; })()');
        await waitFor(async () => (await evaluate('document.querySelectorAll("#line-chart [data-series-code]").length')) === 4, 'country added');
        check('adding a country adds a line', true, addedCode);

        // Aligned mode
        await evaluate('(() => { const el = document.querySelector("#mode-aligned"); el.click(); return true; })()');
        await waitFor(async () => (await evaluate('document.querySelector("#line-chart svg.line-chart__svg")?.getAttribute("data-mode")')) === 'aligned', 'aligned mode');
        check('switching to since-100-cases mode updates the chart', true);

        // Log scale
        await evaluate('(() => { const el = document.querySelector("#log-toggle"); el.click(); return true; })()');
        await waitFor(async () => (await evaluate('document.querySelector("#line-chart svg.line-chart__svg")?.getAttribute("data-scale")')) === 'log', 'log scale');
        check('log scale toggle updates the chart', true);

        // Reset
        await evaluate('(() => { document.querySelector("#reset-btn").click(); return true; })()');
        await waitFor(async () => (await evaluate('document.querySelector("#line-chart [data-series-code]")?.getAttribute("data-series-code") || ""')) === 'USA' && (await evaluate('document.querySelectorAll("#line-chart [data-series-code]").length')) === 3 && (await evaluate('document.querySelector("#metric-select")?.value')) === 'new_cases_smoothed', 'reset');
        check('reset restores default countries and metric', true);

        // Ranking chart & stats table
        const rankingRows = await evaluate('document.querySelectorAll("#ranking-chart [data-code]").length');
        check('ranking chart lists top countries', rankingRows === 10, `${rankingRows} bars`);
        const tableRows = await evaluate('document.querySelectorAll("#stats-table tbody tr").length');
        check('stats table shows selected countries', tableRows === 3, `${tableRows} rows`);

        // Tooltip on chart hover
        await evaluate(`(() => { const overlay = document.querySelector('[data-chart-overlay]'); if (!overlay) return false; const r = overlay.getBoundingClientRect(); overlay.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.4 })); return true; })()`);
        await sleep(200);
        const tooltipVisible = await evaluate('(() => { const t = document.querySelector("[data-chart-tooltip]"); return Boolean(t) && !t.hidden && t.textContent.trim().length > 0; })()');
        check('chart tooltip appears on hover', tooltipVisible);

        // Mobile overflow check
        await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
        await sleep(350);
        const overflow = await evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1');
        check('mobile layout has no horizontal overflow', overflow);
        check('no uncaught page exceptions', pageErrors.length === 0, pageErrors.join('; '));
        check('no console errors', consoleErrors.length === 0, consoleErrors.join('; '));

        const failed = checks.filter((entry) => !entry.ok);
        console.log(`\n${checks.length - failed.length}/${checks.length} browser smoke checks passed.`);
        return failed.length === 0 ? 0 : 1;
    } finally {
        try {
            ws?.close();
        } catch (error) {
            // Ignore close errors.
        }
        browser.kill('SIGKILL');
        server.close();
        await rm(profile, { recursive: true, force: true }).catch(() => {});
    }
}

run()
    .then((code) => {
        process.exitCode = code;
    })
    .catch((error) => {
        console.error(`Browser smoke test failed: ${error.message}`);
        process.exitCode = 1;
    });
