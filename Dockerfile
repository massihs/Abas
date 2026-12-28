FROM node:22-slim AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
COPY --from=build --chown=node:node /app .
RUN mkdir data && chown node:node data
USER node
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "--disable-warning=ExperimentalWarning", "apps/api/src/server.ts"]
