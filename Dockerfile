# Stage 1: Build Main Frontend + Embedded SocialEye Frontend (/socialeye/)
FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY socialeye/frontend/package.json socialeye/frontend/package-lock.json ./socialeye/frontend/
RUN npm --prefix socialeye/frontend ci

COPY . .

ARG VITE_SUPABASE_URL=https://qefoxpcfjjlcswqgjqtk.supabase.co
ARG VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFlZm94cGNmampsY3N3cWdqcXRrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4MzIwNDAsImV4cCI6MjA5OTQwODA0MH0.GuEXoCglXlPRwnT8r9pVMiS-sc26p8jBLb1NEKtAckM
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

# IMPORTANT: Build main app FIRST (clears dist/), then build SocialEye into dist/socialeye
RUN npm run build && npm --prefix socialeye/frontend run build

# Stage 2: Production Server (Node 22 + Python 3 FastAPI SocialEye Backend + Static dist)
FROM node:22-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-venv python3-pip build-essential curl \
    && rm -rf /var/lib/apt/lists/*

COPY socialeye/backend/requirements.txt ./socialeye/backend/requirements.txt
RUN python3 -m venv /app/socialeye-venv && \
    /app/socialeye-venv/bin/pip install --no-cache-dir --upgrade pip && \
    /app/socialeye-venv/bin/pip install --no-cache-dir -r /app/socialeye/backend/requirements.txt

ENV NODE_ENV=production
ENV PORT=3000
ENV SOCIALEYE_PYTHON=/app/socialeye-venv/bin/python
ENV SOCIALEYE_BACKEND_PORT=8000
ENV SOCIALEYE_AUTH_ENABLED=false
ENV PYTHONUNBUFFERED=1

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server.mjs ./server.mjs
COPY --from=builder /app/synergyOpenApiCatalog.mjs ./synergyOpenApiCatalog.mjs
COPY --from=builder /app/mdcInternalDatasetsApi.mjs ./mdcInternalDatasetsApi.mjs
COPY --from=builder /app/platformLogEngine.mjs ./platformLogEngine.mjs
COPY --from=builder /app/aiGatewayEngine.mjs ./aiGatewayEngine.mjs
COPY --from=builder /app/agentToolsRegistry.mjs ./agentToolsRegistry.mjs
COPY --from=builder /app/agenticOrchestrator.mjs ./agenticOrchestrator.mjs
COPY --from=builder /app/unstructuredTransformEngine.mjs ./unstructuredTransformEngine.mjs
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/data ./data_seed
COPY --from=builder /app/socialeye/backend/app ./socialeye/backend/app
COPY --from=builder /app/socialeye/backend/socialeye.db ./socialeye/backend/socialeye.db
COPY --from=builder /app/socialeye/backend/socialeye.db ./data_seed/socialeye.db

RUN mkdir -p /app/data

EXPOSE 3000

CMD ["node", "server.mjs"]
