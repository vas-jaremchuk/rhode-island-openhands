// Deploy — the acceptance criteria of Task 28: one container with a persistent
// SQLite database and media library (reference/spec/01-architecture.md
// §Environments, QUESTIONS Q-8). A Docker build cannot run inside `npm test`,
// so these tests pin the contract the image relies on — base image, production
// install, release-id build, serve command, volumes, health check, non-root
// user, no secrets — and prove that `npm run build` names the bundle after
// `APOS_RELEASE_ID`. `deploy-backup.test.mjs` proves the backup/restore runbook.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  readdir, readFile, rm, stat
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  before, describe, it
} from 'mocha';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const RUNTIME_SOURCES = [ 'app.js', 'lib', 'modules', 'views' ];

// Dockerfile instructions with comments dropped and `\` continuations joined, so
// a rule can be checked against the instruction it belongs to.
function instructions(source) {
  return source
    .replace(/\\\r?\n/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function find(lines, name) {
  return lines.find((line) => new RegExp(`^${name}\\s`, 'i').test(line));
}

function index(lines, pattern) {
  return lines.findIndex((line) => pattern.test(line));
}

async function filesUnder(entry) {
  const info = await stat(entry);
  if (info.isFile()) {
    return [ entry ];
  }
  const entries = await readdir(entry, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((item) => filesUnder(path.join(entry, item.name)))
  );
  return nested.flat();
}

// Every environment variable the server code reads: `process.env.NAME` and the
// `env.NAME` default parameter `lib/contact-settings.js` takes.
async function readEnvironmentNames() {
  const files = (await Promise.all(
    RUNTIME_SOURCES.map((entry) => filesUnder(path.join(REPO_ROOT, entry)))
  )).flat().filter((file) => /\.(?:js|jsx|mjs)$/.test(file));
  const names = new Set();
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    for (const match of source.matchAll(/\b(?:process\.)?env\.([A-Z][A-Z0-9_]*)/g)) {
      names.add(match[1]);
    }
  }
  return [ ...names ].sort();
}

describe('deploy: container image', () => {
  let lines;
  let source;

  before(async () => {
    source = await readFile(path.join(REPO_ROOT, 'Dockerfile'), 'utf8');
    lines = instructions(source);
  });

  it('builds from node:24-slim and installs only production dependencies', () => {
    assert.match(find(lines, 'FROM'), /^FROM\s+node:24-slim\s*$/i);

    const install = index(lines, /^RUN\s+npm ci\b/);
    assert.ok(install >= 0, 'the image installs from the lockfile');
    assert.match(lines[install], /--omit=dev\b/, 'dev dependencies stay out of the image');

    const build = index(lines, /^RUN\s+npm run build\b/);
    assert.ok(build > install, 'the asset build runs after the install');
  });

  it('builds the assets with APOS_RELEASE_ID from the build arg and keeps it at run time', () => {
    const arg = find(lines, 'ARG');
    assert.match(arg, /^ARG\s+APOS_RELEASE_ID\s*$/, 'the release id has no baked default');

    const env = index(lines, /^ENV\s+.*\bAPOS_RELEASE_ID=/);
    assert.ok(env > index(lines, /^ARG\s+APOS_RELEASE_ID/), 'ENV follows the ARG');
    assert.match(
      lines[env],
      /APOS_RELEASE_ID=\$\{APOS_RELEASE_ID\}/,
      'the ENV reuses the build arg'
    );

    const build = index(lines, /^RUN\s+npm run build\b/);
    assert.ok(env < build, 'the build sees the release id');
  });

  it('serves the production build as the non-root node user', () => {
    const cmd = lines.find((line) => /^(?:CMD|ENTRYPOINT)\s/i.test(line));
    assert.match(cmd, /npm",\s*"run",\s*"serve"|npm run serve/);

    const user = find(lines, 'USER');
    assert.match(user, /^USER\s+node$/);
    assert.ok(
      index(lines, /^USER\s+node$/) > index(lines, /^RUN\s+npm run build\b/),
      'the build runs before the user switch'
    );
    assert.doesNotMatch(source, /^USER\s+root\s*$/m);
  });

  it('keeps the database and the media library on volumes', () => {
    const volume = find(lines, 'VOLUME');
    assert.ok(volume, 'the image declares its volumes');
    assert.match(volume, /\/app\/data/);
    assert.match(volume, /\/app\/public\/uploads/);

    const writable = lines.find((line) => /^RUN\s+mkdir -p\s+data\s+public\/uploads/.test(line));
    assert.ok(writable, 'both directories exist and belong to the runtime user');
    assert.match(writable, /chown[^&]*node:node/);
  });

  it('health-checks / on the configured port', () => {
    const health = find(lines, 'HEALTHCHECK');
    assert.ok(health, 'the image declares a health check');
    assert.match(health, /127\.0\.0\.1/);
    assert.match(health, /process\.env\.PORT/);
    assert.match(health, /'\/'/);
  });

  it('bakes no secret into the image', () => {
    for (const name of [ 'SESSION_SECRET', 'SMTP_URL', 'SMTP_FROM', 'APOS_ADMIN_PASSWORD' ]) {
      assert.ok(
        !lines.some((line) => /^ENV\s/.test(line) && line.includes(name)),
        `${name} is not an ENV default`
      );
    }
    assert.ok(
      !lines.some((line) => /^COPY\s+.*\.env\b/.test(line)),
      'the build never copies an env file'
    );
    assert.ok(
      !lines.some((line) => /^COPY\s+(?:--\S+\s+)*\.\s+\.\s*$/.test(line)),
      'the whole context is not copied, so .dockerignore is the only filter'
    );
  });
});

describe('deploy: build context', () => {
  it('keeps runtime state, secrets and dev-only folders out of the image', async () => {
    const source = await readFile(path.join(REPO_ROOT, '.dockerignore'), 'utf8');
    const ignored = source
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));

    for (const entry of [
      'data',
      'public/uploads',
      'public/apos-frontend',
      'apos-build',
      'node_modules',
      '.env',
      '.git',
      'test',
      'reference'
    ]) {
      assert.ok(ignored.includes(entry), `.dockerignore excludes ${entry}`);
    }
  });
});

describe('deploy: production build', function () {
  this.timeout(180000);

  it('names the asset bundle after APOS_RELEASE_ID', async () => {
    const releaseId = `test-${Date.now().toString(36)}`;
    const result = spawnSync('npm', [ 'run', 'build' ], {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        APOS_RELEASE_ID: releaseId
      },
      encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const releaseDir = path.join(
      REPO_ROOT, 'public', 'apos-frontend', 'releases', releaseId, 'default'
    );
    const entries = await readdir(releaseDir).catch(() => []);
    assert.ok(entries.includes('apos-bundle.css'), `the build wrote ${releaseDir}`);
    assert.ok(
      entries.some((entry) => entry.endsWith('.js')),
      'the build wrote the JavaScript bundles'
    );

    // The next `npm run build` owns this directory; this release id was a probe.
    await rm(path.dirname(releaseDir), {
      recursive: true,
      force: true
    });
  });
});

describe('deploy: runbook', () => {
  it('documents every environment variable the server reads', async () => {
    const docs = await readFile(path.join(REPO_ROOT, 'docs', 'deploy.md'), 'utf8');
    const names = await readEnvironmentNames();

    // APOS_RELEASE_ID is read by Apostrophe core, PORT and APOS_BASE_URL by the
    // container and the login module; they are not `process.env` in project code.
    for (const name of [ ...names, 'APOS_RELEASE_ID', 'PORT', 'APOS_BASE_URL' ]) {
      assert.ok(docs.includes(`\`${name}\``), `docs/deploy.md documents ${name}`);
    }
  });

  it('documents the first start, backup, restore, PostgreSQL move and secret rotation', async () => {
    const docs = await readFile(path.join(REPO_ROOT, 'docs', 'deploy.md'), 'utf8');

    assert.match(docs, /docker build[\s\S]*--build-arg APOS_RELEASE_ID/, 'how to build');
    assert.match(docs, /npm run setup/, 'the first start');
    assert.match(docs, /docker volume create/, 'the volumes');
    assert.match(docs, /apos-db-dump/, 'how to back up');
    assert.match(docs, /apos-db-restore/, 'how to restore');
    assert.match(docs, /postgres:\/\//, 'how to move to PostgreSQL');
    assert.match(docs, /openssl rand -hex 32/, 'how to generate a new session secret');
    assert.match(docs, /SESSION_SECRET/, 'the secret to rotate');
  });
});
