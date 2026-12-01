# The whole site as one container (reference/spec/01-architecture.md
# §Environments, QUESTIONS Q-8). The image holds the code and the production
# asset build; the SQLite database and the media library live on two volumes,
# so a container can be replaced without losing content.
FROM node:24-slim

# `APOS_RELEASE_ID` names the release: Apostrophe publishes the fingerprinted
# bundle under `/apos-frontend/releases/<id>/` and refuses to run in production
# without it (reference/spec/01-architecture.md §Configuration). The build and
# the running server must agree on the id, so the build arg becomes an ENV for
# the rest of the image. Required: an empty value makes the build fail with
# Apostrophe's own error instead of shipping a bundle the server cannot find.
ARG APOS_RELEASE_ID
ENV APOS_RELEASE_ID=${APOS_RELEASE_ID}

WORKDIR /app

# Manifests first, so editing code does not reinstall the native modules
# (`better-sqlite3`, `sharp` ship prebuilt linux-x64 binaries; no compiler is
# installed here). `--omit=dev` keeps mocha, ESLint and Playwright out of the
# runtime image; the asset build only needs production dependencies.
COPY --chown=node:node package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --no-audit --no-fund

# Everything the server reads: the module registry, templates, the client
# source the asset build compiles, and the images `npm run setup` imports.
COPY --chown=node:node app.js ./
COPY --chown=node:node lib ./lib
COPY --chown=node:node modules ./modules
COPY --chown=node:node views ./views
COPY --chown=node:node public ./public
COPY --chown=node:node fixtures ./fixtures

ENV NODE_ENV=production \
    PORT=3000 \
    APOS_DB_URI=sqlite://data/site.db

# The production bundle, named by the release id. The manifest records the files
# it emitted, so the build runs after the source is in place. Root creates the
# output; hand it to the runtime user below.
RUN npm run build

# Writable state. `data/` holds the SQLite file (and the build cache),
# `public/uploads/` the media library. Both are volumes: everything an editor
# changes survives a new container.
RUN mkdir -p data public/uploads \
  && chown -R node:node /app/apos-build /app/public/apos-frontend data public/uploads
VOLUME [ "/app/data", "/app/public/uploads" ]

# No secrets are baked in: `.env` is not copied (see `.dockerignore`) and
# SESSION_SECRET, SMTP_URL and APOS_ADMIN_PASSWORD arrive as environment
# variables at run time (docs/deploy.md).
USER node

EXPOSE 3000

# `/` needs the database, so it answers only once migrations and the seed have
# run (`npm run setup` on first start). `fetch` is built into Node 24.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/').then((res) => process.exit(res.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "serve"]
