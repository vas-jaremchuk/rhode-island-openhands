#!/usr/bin/env node
// `npm run perf` — the performance budget from
// reference/spec/04-frontend.md §Performance budget, measured the way the
// acceptance criteria name it: Lighthouse on the production build, mobile
// emulation with simulated network and CPU throttling.
//
//   performance ≥ 90, LCP < 2.5 s, CLS < 0.05
//
// Not part of `npm run ci` (the browser tests are). Run it after a change that
// can affect the first load; it builds the assets and seeds a throwaway SQLite
// database, then serves that build from its own process.
//
// Set `PERF_URL` to measure an already running server instead (the script then
// builds, seeds and starts nothing). `CHROME_PATH` selects the browser;
// `/usr/bin/chromium` is the sandbox's.
import { spawn } from 'node:child_process';
import {
  existsSync, rmSync
} from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PERF_PORT || 3200);
const DB = process.env.PERF_DB || 'data/perf.db';
const SERVER_URL = `http://localhost:${PORT}/`;
const READY_TIMEOUT_MS = 60000;
const POLL_INTERVAL_MS = 500;

// The acceptance criteria, as numbers.
export const BUDGET = {
  performance: 90,
  lcp: 2500,
  cls: 0.05
};

// The numbers the report is compared against, with Lighthouse's own audit ids.
export function readMetrics(result) {
  const { categories, audits } = result.lhr;
  return {
    performance: Math.round((categories.performance.score || 0) * 100),
    lcp: audits['largest-contentful-paint'].numericValue,
    cls: audits['cumulative-layout-shift'].numericValue
  };
}

// `{ ok, failures }` for a metrics object; each failure names the value and the
// budget it missed.
export function checkBudget({
  performance, lcp, cls
}) {
  const failures = [];
  if (performance < BUDGET.performance) {
    failures.push(`performance ${performance} < ${BUDGET.performance}`);
  }
  if (lcp >= BUDGET.lcp) {
    failures.push(`LCP ${(lcp / 1000).toFixed(2)} s ≥ ${(BUDGET.lcp / 1000).toFixed(1)} s`);
  }
  if (cls >= BUDGET.cls) {
    failures.push(`CLS ${cls.toFixed(3)} ≥ ${BUDGET.cls}`);
  }
  return {
    ok: failures.length === 0,
    failures
  };
}

function environment(extra = {}) {
  return {
    ...process.env,
    NODE_ENV: 'production',
    APOS_DB_URI: `sqlite://${DB}`,
    ...extra
  };
}

// Runs `node app <args>` to completion with the production environment.
function runApp(args, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [ 'app', ...args ], {
      cwd: ROOT,
      env: environment(),
      stdio: 'inherit'
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${label} exited with ${code}`));
      }
    });
  });
}

function removeDatabase() {
  for (const suffix of [ '', '-wal', '-shm' ]) {
    rmSync(path.join(ROOT, DB + suffix), { force: true });
  }
}

async function waitForServer() {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(SERVER_URL);
      if (response.ok) {
        return;
      }
    } catch {
      // Not listening yet.
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`the production server did not answer ${SERVER_URL} within ${READY_TIMEOUT_MS / 1000}s`);
}

// Builds the assets, seeds a fresh database and starts the production server.
// Returns a `stop()` that ends the server and removes the database.
async function startProduction() {
  removeDatabase();
  await runApp([ '@apostrophecms/migration:migrate' ], 'migrate');
  await runApp([ 'site:seed' ], 'seed');
  await runApp([ '@apostrophecms/asset:build' ], 'asset build');

  const server = spawn(process.execPath, [ 'app' ], {
    cwd: ROOT,
    env: environment({ PORT: String(PORT) }),
    stdio: 'inherit'
  });
  await waitForServer();

  return {
    stop() {
      server.kill('SIGTERM');
      removeDatabase();
    }
  };
}

async function runLighthouse(url) {
  const chromePath = process.env.CHROME_PATH ||
    ([ '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome' ]
      .find((candidate) => existsSync(candidate)));
  const chrome = await launch({
    chromePath,
    chromeFlags: [ '--headless=new', '--no-sandbox', '--disable-dev-shm-usage' ]
  });
  try {
    const result = await lighthouse(url, {
      port: chrome.port,
      output: 'json',
      logLevel: 'error'
    }, {
      extends: 'lighthouse:default',
      settings: {
        // The budget is the mobile one; these are Lighthouse's mobile defaults,
        // spelled out so a future default change cannot silently alter it.
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        screenEmulation: {
          mobile: true,
          width: 375,
          height: 667,
          deviceScaleFactor: 2,
          disabled: false
        }
      }
    });
    if (!result) {
      throw new Error('lighthouse returned no result');
    }
    return result;
  } finally {
    await chrome.kill();
  }
}

async function main() {
  const url = process.env.PERF_URL || SERVER_URL;
  let server = null;
  try {
    if (!process.env.PERF_URL) {
      server = await startProduction();
    }
    const result = await runLighthouse(url);
    const metrics = readMetrics(result);
    const report = result.report;
    const reportPath = path.join(ROOT, 'perf-report.json');
    await writeFile(reportPath, report);

    const { ok, failures } = checkBudget(metrics);
    console.log(
      `perf: performance ${metrics.performance}, ` +
      `LCP ${(metrics.lcp / 1000).toFixed(2)} s, ` +
      `CLS ${metrics.cls.toFixed(3)} (${reportPath})`
    );
    if (!ok) {
      console.error(`perf: over budget — ${failures.join('; ')}`);
      process.exitCode = 1;
    }
  } finally {
    server?.stop();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
