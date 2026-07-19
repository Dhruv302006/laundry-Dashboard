# --- STAGE 1: BUILD FRONTEND ---
FROM node:20-slim AS frontend-builder
WORKDIR /app

# Copy root dependencies config and lock file
COPY package*.json ./
RUN npm install

# Copy frontend source files
COPY index.html vite.config.js tailwind.config.js* ./
COPY src/ ./src/
COPY public/ ./public/

# Build client distribution bundle (dist)
RUN npm run build

# --- STAGE 2: BUILD RUNTIME RUNNER ---
FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production

# Install sqlite3 native build pre-requisites if any (slim image is debian-based)
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

# Setup backend service
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --only=production

# Copy backend files
COPY server/server.js server/db.js ./
COPY server/middleware/ ./middleware/
COPY server/helpers/ ./helpers/
COPY server/routes/ ./routes/

# Copy built frontend from Stage 1 to /app/dist
WORKDIR /app
COPY --from=frontend-builder /app/dist ./dist

EXPOSE 5000

# Start Express server (serves both API and frontend build assets)
CMD ["node", "server/server.js"]
