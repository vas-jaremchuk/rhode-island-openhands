// Deploy — persistence and the backup/restore runbook of Task 28
// (docs/deploy.md). The acceptance criteria are: a restart keeps content and
// uploads, and following the runbook for backup and restore into a fresh volume
// shows the same site. These tests prove both against a real seeded database
// with the same `apos-db-dump` / `apos-db-restore` binaries the runbook uses
// (reference/spec/01-architecture.md §Environments, QUESTIONS Q-8).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  after, before, describe, it
} from 'mocha';
import {
  login, startApos, testDbPath
} from './helpers.mjs';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DUMP_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'apos-db-dump');
const RESTORE_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'apos-db-restore');
const UPLOADS = path.join(REPO_ROOT, 'public', 'uploads', 'attachments');
const MAX_BUFFER = 64 * 1024 * 1024;
const DB_SUFFIXES = [ '', '-wal', '-shm' ];

function run(bin, args, options = {}) {
  const result = spawnSync(bin, args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
    ...options
  });
  assert.equal(result.status, 0, `${path.basename(bin)}: ${result.stderr || result.stdout}`);
  return result.stdout;
}

// What a visitor sees: the home page widget order, the published pieces and the
// Global title. Identical before and after a restart or a restore.
async function content(site) {
  const req = site.apos.task.getAnonReq();
  const [ home, news, community, partners, images, global ] = await Promise.all([
    site.apos.page.find(req, { slug: '/' }).toObject(),
    site.apos.modules['news-item'].find(req, {}).sort({ slug: 1 }).toArray(),
    site.apos.modules['community-post'].find(req, {}).sort({ slug: 1 }).toArray(),
    site.apos.modules['college-partner'].find(req, {}).sort({ slug: 1 }).toArray(),
    site.apos.image.find(req, {}).sort({ slug: 1 }).toArray(),
    site.apos.modules['@apostrophecms/global'].findGlobal(req)
  ]);
  return {
    widgets: (home?.main?.items || [])
      .map(({ type, variant }) => variant ? `${type}:${variant}` : type),
    news: news.map(({ slug, title }) => `${slug} ${title}`),
    community: community.map(({ slug, title }) => `${slug} ${title}`),
    partners: partners.map(({ slug, title }) => `${slug} ${title}`),
    images: images.map(({ slug }) => slug),
    siteTitle: global?.siteTitle
  };
}

async function uploadFiles() {
  return (await readdir(UPLOADS)).sort();
}

describe('deploy: persistence and restore', function () {
  this.timeout(180000);

  const databases = [];
  const instances = [];
  // The seed uses APOS_ADMIN_PASSWORD when it is set; the runbook's first start
  // sets it too, so the restored site must accept the same password.
  const adminPassword = process.env.APOS_ADMIN_PASSWORD || 'admin';
  let site;
  let currentDb;

  function newDb() {
    const db = testDbPath();
    databases.push(db);
    return db;
  }

  async function boot(db) {
    currentDb = db;
    site = await startApos({ db });
    instances.push(site);
    return site;
  }

  before(async () => {
    await boot(newDb());
    await site.apos.task.invoke('site:seed');
  });

  after(async () => {
    for (const instance of instances.reverse()) {
      await instance.stop();
    }
    for (const db of databases) {
      await Promise.all(DB_SUFFIXES.map((suffix) => rm(db + suffix, { force: true })));
    }
  });

  it('keeps content and uploads across a restart', async () => {
    const beforeRestart = await content(site);
    const uploadsBefore = await uploadFiles();
    assert.ok(beforeRestart.widgets.length > 0, 'the seed built the home page');
    assert.ok(uploadsBefore.length > 0, 'the seed imported images');

    // A container restart destroys the process; only the volumes survive.
    await site.apos.destroy();
    await boot(currentDb);

    assert.deepEqual(await content(site), beforeRestart);
    assert.deepEqual(await uploadFiles(), uploadsBefore);
    assert.equal((await fetch(`${site.url}/`)).status, 200);
  });

  it('restores a dump into a fresh database, admin user included', async () => {
    const original = await content(site);

    const dump = run(DUMP_BIN, [ `sqlite://${currentDb}` ]);
    assert.match(dump, /"_collection":"aposDocs"/, 'the dump holds the documents');
    assert.match(dump, /"_collection":"aposUsersSafe"/, 'the dump holds the users');

    const restoredDb = newDb();
    run(RESTORE_BIN, [ `sqlite://${restoredDb}` ], {
      input: dump
    });

    await site.apos.destroy();
    await boot(restoredDb);

    assert.deepEqual(await content(site), original, 'the restored site shows the same content');
    assert.equal((await fetch(`${site.url}/`)).status, 200);

    // `/login` works on the restored site: the admin user came back with the dump.
    const jar = await login(site.url, 'admin', adminPassword);
    const whoami = await jar.get('/api/v1/@apostrophecms/login/whoami');
    assert.equal(whoami.status, 200);
    assert.equal((await whoami.json()).username, 'admin');
  });

  it('keeps the media library on the uploads volume, so the dump is metadata only', async () => {
    const records = run(DUMP_BIN, [ `sqlite://${currentDb}` ])
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const attachments = records.filter(({ _collection, _doc }) =>
      _collection === 'aposAttachments' && _doc);

    assert.ok(attachments.length > 0, 'the dump has the attachment records');
    for (const { _doc } of attachments) {
      const file = path.join(UPLOADS, `${_doc._id}-${_doc.name}.${_doc.extension}`);
      assert.ok(existsSync(file), `${_doc.name}.${_doc.extension} is on the uploads volume`);
      assert.ok(
        !('data' in _doc) && !('path' in _doc),
        'the attachment row is metadata, not the file'
      );
    }
  });
});
