// Contact form service — reference/spec/03-backend.md §7. Accepts the form
// from the enhanced client (JSON) and from a plain browser post (form encoded),
// validates it, stores a private `contact-submission` and emails the Global
// recipients. The module renders `views/notification.jsx` through
// `@apostrophecms/email` (SMTP_URL, JSON transport when unset).
import { createHash } from 'node:crypto';

// A browser that submits sooner than this never saw the form long enough to
// fill it in, so the submission is treated as a bot (spec §7 step 1).
const MIN_FILL_MS = 3000;
// Five submissions per IP per ten minutes, then 429 (spec §7 step 2).
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
// Bound on the in-memory map so a stream of addresses cannot grow it forever.
const RATE_LIMIT_MAX_KEYS = 10000;
const META_STRING_MAX = 500;
const SUCCESS_REDIRECT = '/?sent=1#contact';
const ERROR_REDIRECT = '/?error=1#contact';

export default {
  init(self) {
    // In-memory rate limiting is enough for one instance (spec §7); server
    // tests clear it between cases.
    self.rateLimits = new Map();
  },
  apiRoutes(self) {
    return {
      post: {
        async submit(req) {
          const result = await self.handle(req);
          if (self.isFormPost(req)) {
            req.res.redirect(303, result.ok ? SUCCESS_REDIRECT : ERROR_REDIRECT);
            return;
          }
          if (!result.ok) {
            // The apiRoutes wrapper always answers 200 with the returned value;
            // the documented JSON error body needs a status of its own. Write
            // it here and return undefined, which the wrapper cannot send twice.
            req.res.status(result.status).json({
              ok: false,
              errors: result.errors
            });
            return;
          }
          return {
            ok: true,
            message: result.message
          };
        }
      }
    };
  },
  methods(self) {
    return {
      async handle(req) {
        const settings = await self.apos.modules['@apostrophecms/global']
          .getContactSettings(req);
        const input = req.body || {};

        // Silent drop: answer exactly like a success so a bot learns nothing.
        if (self.isHoneypotFilled(input) || self.isTooFast(input)) {
          return {
            ok: true,
            message: settings.successMessage
          };
        }

        const ipHash = self.hashIp(req);
        if (!self.consumeRateLimit(ipHash)) {
          return {
            ok: false,
            status: 429,
            errors: {}
          };
        }

        const validation = await self.validate(input, settings);
        if (!validation.ok) {
          return validation;
        }

        const doc = await self.store(req, validation.doc, ipHash);
        if (await self.notify(req, doc, settings)) {
          doc.emailSent = true;
          await self.apos.modules['contact-submission'].update(self.apos.task.getReq(), doc);
        }

        return {
          ok: true,
          message: settings.successMessage
        };
      },

      // Convert through the `contact-submission` schema so required fields,
      // the email format and the max length behave the same as a save in the
      // admin (spec §7 step 3). `areaOfInterest` is also checked against the
      // Global list, which is the only source of valid values (Q-10).
      async validate(input, settings) {
        const submission = self.apos.modules['contact-submission'];
        const doc = submission.newInstance();
        const errors = {};
        try {
          await submission.convert(self.apos.task.getReq(), {
            fullName: input.fullName,
            email: input.email,
            areaOfInterest: input.areaOfInterest
          }, doc);
        } catch (error) {
          Object.assign(errors, self.fieldErrors(error));
        }

        const areas = settings.areas.map((area) => area.value);
        if (!areas.includes(doc.areaOfInterest)) {
          errors.areaOfInterest ||= 'Choose one of the listed areas of interest.';
        }

        if (Object.keys(errors).length) {
          return {
            ok: false,
            status: 400,
            errors
          };
        }
        return {
          ok: true,
          doc
        };
      },

      // `schema.convert` throws one error per invalid field; the form contract
      // is `{ field: message }` (spec §7 step 3).
      fieldErrors(error) {
        const errors = {};
        for (const entry of Array.isArray(error) ? error : [ error ]) {
          const name = entry.path || entry.name;
          errors[name] = self.fieldMessage(entry);
        }
        return errors;
      },

      fieldMessage(error) {
        if (error.name === 'required') {
          return 'This field is required.';
        }
        if (error.name === 'invalid' && error.path === 'email') {
          return 'Enter a valid email address.';
        }
        if (error.name === 'invalid' && error.path === 'areaOfInterest') {
          return 'Choose one of the listed areas of interest.';
        }
        return 'Enter a valid value.';
      },

      // The raw IP is only ever hashed: `meta.ipHash` keeps a salted SHA-256
      // for abuse follow-up and never the address itself (spec §5 and §7).
      hashIp(req) {
        const salt = process.env.SESSION_SECRET || 'organo-ri-dev-only-secret';
        return createHash('sha256')
          .update(`${salt}:${req.ip || ''}`)
          .digest('hex');
      },

      isHoneypotFilled(input) {
        return self.apos.launder.string(input.website).length > 0;
      },

      // A missing or non-numeric `ts` carries no timing signal, so only a real
      // recent timestamp drops the submission.
      isTooFast(input) {
        const ts = Number(input.ts);
        return Number.isFinite(ts) && (Date.now() - ts) < MIN_FILL_MS;
      },

      isFormPost(req) {
        return Boolean(req.is('application/x-www-form-urlencoded'));
      },

      consumeRateLimit(key) {
        const now = Date.now();
        const windowStart = now - RATE_LIMIT_WINDOW_MS;
        const timestamps = (self.rateLimits.get(key) || [])
          .filter((time) => time > windowStart);

        if (timestamps.length >= RATE_LIMIT_MAX) {
          self.rateLimits.set(key, timestamps);
          return false;
        }

        timestamps.push(now);
        self.rateLimits.set(key, timestamps);

        if (self.rateLimits.size > RATE_LIMIT_MAX_KEYS) {
          self.rateLimits.delete(self.rateLimits.keys().next().value);
        }
        return true;
      },

      async store(req, doc, ipHash) {
        // Read-only metadata is captured by the service, never by the visitor
        // (the field is `readOnly`, so `convert` leaves it alone).
        doc.meta = {
          ipHash,
          userAgent: self.apos.launder.string(req.get('user-agent')).slice(0, META_STRING_MAX),
          referer: self.apos.launder.string(req.get('referer')).slice(0, META_STRING_MAX)
        };
        return self.apos.modules['contact-submission'].insert(self.apos.task.getReq(), doc);
      },

      // Email the configured recipients (spec §7 step 5). `@apostrophecms/email`
      // renders `views/notification.jsx` and sends it through SMTP_URL, or
      // through the JSON transport when the variable is unset. Nothing here
      // logs the visitor's name or address.
      async notify(req, doc, settings) {
        if (!settings.recipients.length) {
          self.logWarn(req, 'contact-form-recipients', 'No contact form recipients are configured; the submission was stored without an email.');
          return false;
        }
        if (!process.env.SMTP_URL) {
          self.logInfo(req, 'contact-form-email', 'SMTP_URL is not set; the notification was generated with the JSON transport.');
        }
        try {
          await self.email(req, 'notification', {
            fullName: doc.fullName,
            email: doc.email,
            areaOfInterest: doc.areaOfInterest,
            submittedAt: new Date().toISOString()
          }, {
            to: settings.recipients.join(', '),
            subject: 'New contact form submission'
          });
          return true;
        } catch {
          self.logWarn(req, 'contact-form-email', 'The notification email could not be sent; the submission is stored.');
          return false;
        }
      }
    };
  }
};
