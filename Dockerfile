FROM node:22-slim AS build
WORKDIR /app
ARG BASE_PATH=
COPY . .
RUN npm ci && npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
COPY --from=build --chown=node:node /app .
RUN mkdir data && chown node:node data
USER node
ARG BASE_PATH=
ARG DEMO_MODE=
ARG TRUST_PROXY=
ENV NODE_ENV=production BASE_PATH=$BASE_PATH DEMO_MODE=$DEMO_MODE TRUST_PROXY=$TRUST_PROXY
EXPOSE 4000
CMD ["node", "--disable-warning=ExperimentalWarning", "apps/api/src/server.ts"]
