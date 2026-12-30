FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY client/src ./client/src
COPY server/src ./server/src
COPY shared/src ./shared/src
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY client/*.html client/*.css ./client/
COPY client/assets ./client/assets
COPY server/migrations ./server/migrations
COPY scripts/homolog.mjs ./scripts/
USER node
CMD ["node", "scripts/homolog.mjs", "docker-serve"]
