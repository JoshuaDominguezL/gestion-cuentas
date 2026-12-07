# ── Etapa 1: compilar el frontend (Vite → estáticos) ──
FROM node:20-alpine AS build-frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── Etapa 2: backend + frontend compilado en una sola imagen ──
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

# Dependencias del backend (solo producción)
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Código del backend
COPY backend/ ./

# Frontend compilado servido por el backend desde ./public
COPY --from=build-frontend /app/frontend/dist ./public

EXPOSE 3001
CMD ["node", "server.js"]
