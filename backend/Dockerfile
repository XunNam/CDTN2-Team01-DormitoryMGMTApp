FROM node:26-bookworm-slim AS build
WORKDIR /app/backend
RUN npm install --global npm@11.21.3
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

FROM node:26-bookworm-slim AS runtime
WORKDIR /app/backend
RUN chown node:node /app/backend
COPY --from=build --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=build --chown=node:node /app/backend/dist ./dist
COPY --chown=node:node backend/package.json ./
COPY --chown=node:node backend/tools/demo-data.mjs backend/tools/demo-init.mjs backend/tools/docker-start.mjs ./tools/
COPY --chown=node:node SQL/schema.sql /app/SQL/schema.sql
ENV HOST=0.0.0.0
USER node
EXPOSE 3001
CMD ["node", "tools/docker-start.mjs"]
