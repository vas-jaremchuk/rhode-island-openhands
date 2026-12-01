# Deploying the site

The site is one container: a Node process, a SQLite database at `data/site.db`
and the media library at `public/uploads/` (reference/spec/01-architecture.md
§Environments, QUESTIONS Q-8). Both paths are volumes, so replacing the
container never loses content. For more than one instance, move the database to
PostgreSQL (see [Moving to PostgreSQL](#moving-to-postgresql)).

The image runs as the unprivileged `node` user and contains no secrets.

## Build the image

```sh
docker build \
  --build-arg APOS_RELEASE_ID="$(git rev-parse --short HEAD)" \
  -t organo-ri:latest .
```

`APOS_RELEASE_ID` is required. Apostrophe names the fingerprinted asset bundle
after it (`/apos-frontend/releases/<id>/`) and refuses to start in production
without one. Use a new value for every release: that is what busts the browser
cache. The Dockerfile bakes the build arg into an `ENV`, so `npm run serve`
reads the same id the build used. Do not override it at run time.

`.dockerignore` keeps `data/`, `public/uploads/`, `.env`, `node_modules`, the
tests and the reference material out of the build context.

## Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `APOS_RELEASE_ID` | set at build | Names the asset bundle. Baked into the image; must match at run time (the Dockerfile handles it). |
| `SESSION_SECRET` | yes in production | Signs the session cookie. Generate one per environment (see [Rotating `SESSION_SECRET`](#rotating-session_secret)). Without it the image falls back to a development value. |
| `APOS_DB_URI` | no | `sqlite://data/site.db` (the image default). Set a `postgres://…` URL to move to PostgreSQL. |
| `PORT` | no | HTTP port, `3000` (the image default). |
| `APOS_ADMIN_PASSWORD` | first start only | Password of the `admin` user that `npm run setup` creates. Defaults to `admin`; set it, then change the password in the admin UI. |
| `SMTP_URL` | yes in production | Nodemailer connection URL for contact-form notifications. Without it the JSON transport is used and nothing is delivered. |
| `SMTP_FROM` | no | From address of those emails. |
| `CONTACT_TO` | no | Fallback recipient when Global → Contact → recipients is empty. |
| `APOS_BASE_URL` | no | Absolute origin for canonical/Open Graph URLs and password reset, e.g. `https://rhode-island.example.com`. |
| `NODE_ENV` | set by the image | `production`. Do not change it: development mode serves assets differently and skips the release id. |

Keep these in an env file or a secret store outside the repository. Nothing is
read from `.env` inside the image (`app.js` loads `dotenv` only outside
production, and the file is never copied).

`docker run --env-file .env.production …` reads a file of `NAME=value` lines.

## First start

Create the two volumes and run the migrations and seed once, on the empty
database:

```sh
docker volume create organo-ri-data
docker volume create organo-ri-uploads

docker run --rm \
  --env-file .env.production \
  -v organo-ri-data:/app/data \
  -v organo-ri-uploads:/app/public/uploads \
  organo-ri:latest npm run setup
```

`npm run setup` runs `node app @apostrophecms/migration:migrate` and then
`node app site:seed`: it creates the admin user, imports `fixtures/images/`
into the media library, fills the Global settings, adds the news items,
community posts and college partners, and publishes the home page. It is
idempotent, so it is also safe to re-run after an upgrade.

Then start the site:

```sh
docker run -d \
  --name organo-ri \
  --restart unless-stopped \
  --env-file .env.production \
  -p 3000:3000 \
  -v organo-ri-data:/app/data \
  -v organo-ri-uploads:/app/public/uploads \
  organo-ri:latest
```

Wait for the health check, which requests `/` every 30 seconds and allows the
first minute for migrations:

```sh
docker inspect --format '{{.State.Health.Status}}' organo-ri   # → healthy
```

Then check `http://localhost:3000/` answers 200 and log in at
`http://localhost:3000/login` with the admin user (`admin` and the
`APOS_ADMIN_PASSWORD` you set). Change the password in the admin UI.

Follow the logs with `docker logs -f organo-ri`.

## Backup

A faithful backup has two parts: the database dump and the uploads directory.
The dump holds content, users and sessions; the uploads hold the image files
the content points at.

Take a cold backup so nothing writes while the dump runs:

```sh
docker stop organo-ri

docker run --rm \
  -v organo-ri-data:/app/data \
  organo-ri:latest ./node_modules/.bin/apos-db-dump sqlite://data/site.db \
  > "organo-ri-$(date +%F).jsonl"

docker run --rm \
  -v organo-ri-uploads:/app/public/uploads \
  -v "$PWD:/backup" \
  organo-ri:latest sh -c "tar -C /app/public/uploads -cf /backup/organo-ri-uploads-$(date +%F).tar ."

docker start organo-ri
```

The dump is NDJSON, one line per document, and the same format for every
database adapter. `docker exec organo-ri ./node_modules/.bin/apos-db-dump
sqlite://data/site.db > backup.jsonl` works while the site is running, but a
write that lands between two collections makes the snapshot inconsistent, so
prefer the cold backup.

Store both files together. The uploads archive is what makes restored images
render.

## Restore into a fresh volume

The restore replaces the contents of every collection in the dump, so start from
empty volumes. Create them and restore the database:

```sh
docker volume create organo-ri-data-restored

docker run --rm -i \
  -v organo-ri-data-restored:/app/data \
  organo-ri:latest ./node_modules/.bin/apos-db-restore sqlite://data/site.db \
  < organo-ri-2026-01-01.jsonl
```

Restore the uploads into a second fresh volume:

```sh
docker volume create organo-ri-uploads-restored

docker run --rm \
  -v organo-ri-uploads-restored:/app/public/uploads \
  -v "$PWD:/backup:ro" \
  organo-ri:latest sh -c "tar -C /app/public/uploads -xf /backup/organo-ri-uploads-2026-01-01.tar"
```

Start a container on the restored volumes (same `docker run` as above with the
`-restored` volume names). Migrations run on boot; `npm run setup` is idempotent
if you also want the seed to repair content an older dump lacks. The home page
and every image should look the same as the backup, and the admin user should
log in.

## Moving to PostgreSQL

SQLite on a volume is enough for one instance. Use PostgreSQL when you need more
than one container, or a managed database with point-in-time recovery:

1. Set `APOS_DB_URI=postgres://user:password@host:5432/organo_ri` for the
   container (and keep it out of the image, like every other credential).
2. Start the container once so Apostrophe creates the schema and runs the
   migrations. `/` answers only after that; stop the container again.
3. Load the backup into the new database. The dump is adapter-neutral, so a
   SQLite dump restores into PostgreSQL unchanged:

   ```sh
   docker run --rm -i \
     --env-file .env.production \
     organo-ri:latest ./node_modules/.bin/apos-db-restore \
     "postgres://user:password@host:5432/organo_ri" \
     < organo-ri-2026-01-01.jsonl
   ```

4. Start the container against PostgreSQL and check `/` and `/login`.
5. Keep the uploads on the volume (or move them to S3 later by setting
   `APOS_S3_BUCKET`, `APOS_S3_KEY`, `APOS_S3_SECRET`, `APOS_S3_REGION` and
   `APOS_S3_ENDPOINT`; no code change).

Sessions are stored in the database, so they move with it. If the new
environment uses a different `SESSION_SECRET`, everyone signs in again.

## Rotating `SESSION_SECRET`

Sessions are database rows signed with `SESSION_SECRET`. Changing it invalidates
every existing session, including the admin's, so rotate it when a secret may
have leaked and after an operator leaves.

1. Generate a new secret: `openssl rand -hex 32`.
2. Replace `SESSION_SECRET` in the env file or secret store (never in the
   repository and never in the image).
3. Restart the container: `docker restart organo-ri`.
4. Log in again at `/login`.

## Upgrading

Build a new image with a new `APOS_RELEASE_ID`, stop the old container and start
the new one on the same two volumes. Migrations run on boot; the seed is
idempotent if demo content needs repairing. Keep the previous image tag until
the new one reports `healthy`, so a rollback is `docker run` with the old tag.
A migration that rewrote data is not undone by the rollback, so take a backup
first.

## Troubleshooting

- `unhealthy`: read `docker logs organo-ri`. The usual causes are a missing
  `SESSION_SECRET`, an `APOS_DB_URI` that points at a host the container cannot
  reach, or a database that has not been migrated or seeded yet — run
  `npm run setup` on the volumes.
- Images missing after a restore: the database was restored but the uploads
  volume was not, or vice versa. Restore both.
- Contact form accepts submissions but no email arrives: `SMTP_URL` is unset, so
  the JSON transport is used. Check `docker logs organo-ri`.
