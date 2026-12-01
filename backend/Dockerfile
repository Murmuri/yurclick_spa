# ---------- Сборка ----------
FROM node:22-alpine AS build

WORKDIR /app

# Сначала только манифесты — слой с зависимостями кешируется между сборками
COPY package.json package-lock.json ./
COPY packages/api-types/package.json ./packages/api-types/package.json
RUN npm ci --no-audit --no-fund

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY packages ./packages
COPY src ./src
RUN npm run build

# ---------- Runtime ----------
FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/api-types/package.json ./packages/api-types/package.json
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY --from=build /app/packages/api-types/dist ./packages/api-types/dist

USER node
EXPOSE 3000

CMD ["node", "dist/main.js"]
