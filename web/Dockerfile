# syntax=docker/dockerfile:1
# Production image for the Next.js public site (standalone output).

FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# No audit: it looped for 10+ minutes on 24 Dec 2026, and Trivy checks every package nightly.
RUN npm ci --no-audit --no-fund

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build needs no running CMS (data fetches fail soft), but it does need
# the CMS's ADDRESS: next.config.ts rewrites (ad click + impression, view
# tracking, /api/subscribe) are baked into the build. Default = the compose
# service name; override with --build-arg STRAPI_URL=… for other topologies.
ARG STRAPI_URL=http://cms:1337
ENV STRAPI_URL=$STRAPI_URL
# "Continue with Google" on the Insider pop-up; public, not a secret. Empty = no button.
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID=
ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID
RUN npm run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
RUN useradd --create-home --shell /bin/bash nextjs
# Standalone server + the static assets and public files it serves.
COPY --from=build --chown=nextjs:nextjs /app/public ./public
COPY --from=build --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nextjs /app/.next/static ./.next/static
# Saved racing pages live on their own volume (docker-compose.yml), so replacing
# the container never waits for them to be deleted (that kept the site down for
# over a minute on 29 and 30 Dec 2026).
RUN mkdir -p /app/.next/cache && chown nextjs:nextjs /app/.next /app/.next/cache
USER nextjs
EXPOSE 3000
# API_BASE is read at runtime (server-side), set by docker-compose.
CMD ["node", "server.js"]
