# SPDX-License-Identifier: Apache-2.0

FROM node:22-alpine AS builder
WORKDIR /app

ARG VITE_KEYCLOAK_URL=http://localhost:8080
ARG VITE_KEYCLOAK_REALM=itasset-core
ARG VITE_KEYCLOAK_CLIENT_ID=frontend-web
ARG VITE_API_BASE_URL=http://localhost:9080/api/v1
ARG VITE_METABASE_BASE_URL=http://localhost:3002
ARG VITE_METABASE_DASHBOARD_URL=

ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL
ENV VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM
ENV VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_METABASE_BASE_URL=$VITE_METABASE_BASE_URL
ENV VITE_METABASE_DASHBOARD_URL=$VITE_METABASE_DASHBOARD_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
