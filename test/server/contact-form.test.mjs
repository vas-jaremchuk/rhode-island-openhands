// Contact form service — reference/spec/03-backend.md §7 and the acceptance
// criteria of issue #14. Boots the real app, seeds Global and stubs the email
// transport, so every rule (storage, validation, honeypot, rate limit, the
// no-JS redirect) is proved against the real route.
import assert from 'node:assert/strict';
import {
  after, before, beforeEach, describe, it
} from 'mocha';
import {
  createJar, startApos, testDbPath
} from './helpers.mjs';

const DEFAULT_RECIPIENT = 'vasj@sparkdsg.com';
const DEFAULT_SUCCESS_MESSAGE = 'Thank you. We will be in touch.';
const ROUTE = '/api/v1/contact-form/submit';

describe('contact form service', function () {
  this.timeout(180000);

  const db = testDbPath();
  let site;
  let jar;
  let sent;

  const submissionModule = () => site.apos.modules['contact-submission'];
  const formModule = () => site.apos.modules['contact-form'];
  const adminReq = () => site.apos.task.getReq();

  // Every case gets a fresh form render time unless it tests timing itself.
  const valid = (overrides = {}) => ({
    fullName: 'Ada Lovelace',
    email: 'ada@example.com',
    areaOfInterest: 'option-a',
    website: '',
    ts: Date.now() - 5000,
    ...overrides
  });

  const stored = (criteria) => submissionModule().find(adminReq(), criteria).toArray();

  function postJson(data) {
    return jar.post(ROUTE, data);
  }

  function postForm(data) {
    return jar.post(ROUTE, new URLSearchParams(data).toString(), {
      headers: {
        'content-type': 'application/x-www-form-urlencoded'
      }
    });
  }

  before(async () => {
    site = await startApos({ db });
    await site.apos.task.invoke('site:seed');

    // The real transport is created from SMTP_URL on first use; a stub records
    // what would have been delivered (acceptance criterion 1).
    sent = [];
    site.apos.modules['@apostrophecms/email'].transport = {
      async sendMail(message) {
        sent.push(message);
        return {
          messageId: 'stub'
        };
      }
    };

    // GET / sets the `<shortName>.csrf` cookie every unsafe request needs
    // (spec §7, "CSRF").
    jar = createJar(site.url);
    const page = await jar.get('/');
    assert.equal(page.status, 200);
  });

  beforeEach(() => {
    formModule().rateLimits.clear();
    sent.length = 0;
  });

  after(async () => {
    await site.stop();
  });

  it('stores a valid JSON submission and emails the Global recipients', async () => {
    const response = await postJson(valid({
      email: 'valid@example.com'
    }));
    const body = await response.json();

    assert.equal(response.status, 200, JSON.stringify(body));
    assert.deepEqual(body, {
      ok: true,
      message: DEFAULT_SUCCESS_MESSAGE
    });

    const saved = await stored({
      email: 'valid@example.com'
    });
    assert.equal(saved.length, 1, 'exactly one submission is stored');
    assert.equal(saved[0].status, 'new');
    assert.equal(saved[0].emailSent, true);
    assert.equal(saved[0].title, 'Ada Lovelace – option-a');
    assert.match(saved[0].meta.ipHash, /^[a-f0-9]{64}$/, 'the IP is stored as a salted SHA-256');
    assert.equal(typeof saved[0].meta.userAgent, 'string');

    assert.equal(sent.length, 1, 'the transport received one message');
    assert.equal(sent[0].to, DEFAULT_RECIPIENT);
    assert.match(sent[0].html, /Ada Lovelace/);
    assert.match(sent[0].html, /valid@example\.com/);
    assert.match(sent[0].html, /option-a/);
    assert.match(sent[0].html, /Time:/);
  });

  it('rejects a bad email and an unknown area with errors for exactly those fields', async () => {
    const response = await postJson(valid({
      fullName: 'Invalid Visitor',
      email: 'not-an-email',
      areaOfInterest: 'option-z'
    }));
    const body = await response.json();

    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(body.ok, false);
    assert.deepEqual(Object.keys(body.errors).sort(), [ 'areaOfInterest', 'email' ]);
    assert.equal(typeof body.errors.email, 'string');
    assert.equal(typeof body.errors.areaOfInterest, 'string');

    assert.deepEqual(await stored({
      fullName: 'Invalid Visitor'
    }), [], 'nothing is stored');
    assert.equal(sent.length, 0, 'nothing is sent');
  });

  it('rejects a missing required field with an error for that field', async () => {
    const response = await postJson(valid({
      fullName: '',
      email: 'missing-name@example.com'
    }));
    const body = await response.json();

    assert.equal(response.status, 400, JSON.stringify(body));
    assert.deepEqual(Object.keys(body.errors), [ 'fullName' ]);
    assert.deepEqual(await stored({
      email: 'missing-name@example.com'
    }), []);
  });

  it('answers a filled honeypot like a success and stores and sends nothing', async () => {
    const response = await postJson(valid({
      email: 'bot@example.com',
      website: 'https://spam.example/'
    }));
    const body = await response.json();

    assert.equal(response.status, 200, JSON.stringify(body));
    assert.deepEqual(body, {
      ok: true,
      message: DEFAULT_SUCCESS_MESSAGE
    });
    assert.deepEqual(await stored({
      email: 'bot@example.com'
    }), []);
    assert.equal(sent.length, 0);
  });

  it('answers a submission less than three seconds after render like a success', async () => {
    const response = await postJson(valid({
      email: 'too-fast@example.com',
      ts: Date.now()
    }));

    assert.equal(response.status, 200);
    assert.deepEqual(await stored({
      email: 'too-fast@example.com'
    }), []);
    assert.equal(sent.length, 0);
  });

  it('answers the sixth submission from one IP within ten minutes with 429', async () => {
    for (let index = 0; index < 5; index++) {
      const response = await postJson(valid({
        fullName: `Visitor ${index}`,
        email: `visitor-${index}@example.com`
      }));
      assert.equal(response.status, 200, `submission ${index + 1} passes`);
    }

    const response = await postJson(valid({
      fullName: 'Visitor 5',
      email: 'visitor-5@example.com'
    }));
    assert.equal(response.status, 429);
    assert.deepEqual(await stored({
      email: 'visitor-5@example.com'
    }), [], 'the rate-limited submission is not stored');
  });

  it('redirects a valid form-encoded post to /?sent=1#contact', async () => {
    const response = await postForm(valid({
      fullName: 'Form Visitor',
      email: 'form@example.com',
      areaOfInterest: 'option-b',
      ts: String(Date.now() - 5000)
    }));

    assert.equal(response.status, 303);
    assert.equal(response.headers.get('location'), '/?sent=1#contact');

    const saved = await stored({
      email: 'form@example.com'
    });
    assert.equal(saved.length, 1);
    assert.equal(saved[0].status, 'new');
    assert.equal(saved[0].emailSent, true);
    assert.equal(sent.length, 1);
  });

  it('redirects an invalid form-encoded post to /?error=1#contact', async () => {
    const response = await postForm(valid({
      fullName: 'Broken Form Visitor',
      email: 'not-an-email',
      areaOfInterest: 'option-z'
    }));

    assert.equal(response.status, 303);
    assert.equal(response.headers.get('location'), '/?error=1#contact');
    assert.deepEqual(await stored({
      fullName: 'Broken Form Visitor'
    }), []);
    assert.equal(sent.length, 0);
  });

  it('validates the area against the current Global list', async () => {
    const globalModule = site.apos.modules['@apostrophecms/global'];
    const global = await globalModule.findGlobal(site.apos.task.getReq({ mode: 'published' }));
    await globalModule.update(site.apos.task.getReq({ mode: 'published' }), {
      ...global,
      areasOfInterest: [
        {
          label: 'Only option',
          value: 'only-option'
        }
      ]
    });

    try {
      const response = await postJson(valid({
        email: 'old-option@example.com',
        areaOfInterest: 'option-a'
      }));
      assert.equal(response.status, 400);
      assert.deepEqual(Object.keys((await response.json()).errors), [ 'areaOfInterest' ]);
    } finally {
      await globalModule.update(site.apos.task.getReq({ mode: 'published' }), {
        ...global,
        areasOfInterest: [
          {
            label: 'Option A',
            value: 'option-a'
          },
          {
            label: 'Option B',
            value: 'option-b'
          },
          {
            label: 'Option C',
            value: 'option-c'
          }
        ]
      });
    }
  });
});
