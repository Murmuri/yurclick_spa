# ---------- Сборка ----------
FROM node:22-alpine AS build

WORKDIR /app

# Сначала манифесты и опубликованный пакет типов — слой зависимостей кешируется
COPY package.json package-lock.json ./
COPY vendor ./vendor

# puppeteer-core (e2e) браузер не скачивает, поэтому npm ci в образе остаётся лёгким
RUN npm ci --no-audit --no-fund

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src

# Базовый URL API попадает в бандл на этапе сборки
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build

# ---------- Runtime ----------
FROM nginx:1.29-alpine AS runtime

# Шаблон конфигурации: nginx сам подставит ${API_UPSTREAM} при старте контейнера
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
# Заголовки безопасности подключаются из шаблона через include (не являются шаблоном)
COPY nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

# envsubst обрабатывает только шаблоны из /etc/nginx/templates, поэтому подставляем
# единственную нужную переменную — остальные $переменные nginx останутся нетронутыми
ENV NGINX_ENVSUBST_FILTER="^API_UPSTREAM$"
ENV API_UPSTREAM=http://api:3000

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
