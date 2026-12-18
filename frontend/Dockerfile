FROM node:22-bookworm-slim AS build

WORKDIR /app/frontend

ENV NODE_OPTIONS="--max-old-space-size=512 --no-warnings"

COPY . .

ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

ARG VITE_APP_VERSION
ENV VITE_APP_VERSION=${VITE_APP_VERSION}

# Always build from source so `docker compose build && up` ships current UI.
# Low-memory profile for small VPS hosts (NODE_OPTIONS above).
RUN echo "[build] Building frontend with low-memory profile..." \
 && npm ci --no-audit --prefer-offline --ignore-scripts \
 && npx vite build

FROM nginx:1.27-alpine

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80
