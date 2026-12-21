FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Installed separately so a source-only change reuses the cached layer.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
# Next inlines NEXT_PUBLIC_* into the browser bundle at build time, so these
# are build args: setting them on `docker run` would have no effect on the
# client. An image is therefore tied to one Supabase project. Both values are
# public by design (RLS protects the data) — never pass a service-role key.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG SERVER_ACTIONS_EXTRA_ORIGIN
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    SERVER_ACTIONS_EXTRA_ORIGIN=$SERVER_ACTIONS_EXTRA_ORIGIN \
    BUILD_STANDALONE=true
# Without this the build succeeds and every page fails at runtime instead.
RUN : "${NEXT_PUBLIC_SUPABASE_URL:?build arg is required}" \
      "${NEXT_PUBLIC_SUPABASE_ANON_KEY:?build arg is required}"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
# The manifest bypasses the auth proxy, so this checks the server itself and
# doesn't mark the container unhealthy when Supabase is unreachable.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/manifest.webmanifest" || exit 1
CMD ["node", "server.js"]
