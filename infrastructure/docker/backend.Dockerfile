# syntax=docker/dockerfile:1
# NestJS API. Build context: repository root.
FROM node:24-alpine AS build
# Prisma's query/schema engines need OpenSSL, which Alpine does not ship by default
RUN apk add --no-cache openssl
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN npm ci --workspace backend --include-workspace-root=false --no-audit --no-fund
COPY apps/backend apps/backend
WORKDIR /repo/apps/backend
RUN npx prisma generate \
 && npm run build \
 && npm run build:scripts \
 && npm prune --omit=dev --workspace backend

FROM node:24-alpine AS runtime
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app
# npm workspaces hoist most packages to the root node_modules
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/apps/backend/package.json ./
COPY --from=build /repo/apps/backend/prisma ./prisma
COPY --from=build /repo/apps/backend/dist ./dist
COPY --from=build /repo/apps/backend/dist-scripts ./dist-scripts
COPY infrastructure/docker/backend-entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh \
 && mkdir -p /app/storage && chown -R node:node /app/storage
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "dist/main.js"]
