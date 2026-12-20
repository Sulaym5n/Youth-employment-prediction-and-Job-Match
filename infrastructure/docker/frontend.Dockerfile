# syntax=docker/dockerfile:1
# React SPA built with Vite, served by Nginx which also proxies /api to the backend.
FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN npm ci --workspace frontend --include-workspace-root=false --no-audit --no-fund
COPY apps/frontend apps/frontend
RUN npm run build --workspace frontend

FROM nginx:1.27-alpine
COPY infrastructure/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
