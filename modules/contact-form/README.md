# `contact-form`

The contact form service (`reference/spec/03-backend.md` §7). It accepts the
submitted form, validates it, stores a private `contact-submission` and emails
the recipients configured in Global → Contact (Q-10).

Route: `POST /api/v1/contact-form/submit`, registered through `apiRoutes`
(`modules/contact-form/index.js`). Both JSON (the enhanced client) and
`application/x-www-form-urlencoded` (the no-JS form) are accepted.

## Request

| Field | Notes |
|-------|-------|
| `fullName` | Required, max 120. |
| `email` | Required, must be a valid address. |
| `areaOfInterest` | Required; must be one of the Global `areasOfInterest` values (Q-10). |
| `website` | Honeypot; a real visitor leaves it empty. |
| `ts` | Form render timestamp in milliseconds (`Date.now()`). |

## Processing

1. A filled `website`, or a `ts` less than 3 seconds old, answers as a success
   and stores and sends nothing (spec §7 step 1).
2. More than 5 submissions from one IP in 10 minutes answer `429`. The counter
   is an in-memory `Map` (`self.rateLimits`), which is enough for one instance.
3. Fields are converted through the `contact-submission` schema; the area is
   checked against Global. Invalid fields answer
   `400 { ok: false, errors: { field: message } }` and store nothing.
4. The submission is inserted with an elevated request (`status: new`,
   `emailSent: false`) and `meta` filled by the service. `meta.ipHash` is a
   salted SHA-256 of the IP; the address is never stored or logged.
5. The notification email goes to `contactRecipients` through
   `self.email(req, 'notification', …)`. The body is `views/notification.jsx`.
   `emailSent` becomes `true` once the transport accepts the message.
6. JSON answers `200 { ok: true, message }`; a form post answers `303` to
   `/?sent=1#contact` (or `/?error=1#contact` on failure).

## Email configuration

`@apostrophecms/email` is configured in `app.js`:

| Env | Meaning |
|-----|---------|
| `SMTP_URL` | Nodemailer connection URL. When unset, a JSON transport is used and the service logs that no delivery was attempted. |
| `SMTP_FROM` | From address; defaults to `Organogenesis Rhode Island <noreply@organo-ri.local>`. |
| `CONTACT_TO` | Fallback recipient when Global → Contact → recipients is empty. |

## Tests

`test/server/contact-form.test.mjs` boots the real app, stubs the email
transport and proves every acceptance rule: valid JSON, field errors, honeypot,
the sixth submission in ten minutes and the form-encoded redirect.
