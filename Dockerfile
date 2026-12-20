# Build the React/Vite frontend.
FROM node:22-alpine AS frontend-build

WORKDIR /app/frontend

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# An empty API base URL makes production requests same-origin (/api/...).
ARG VITE_API_BASE_URL=
ARG VITE_API_TIMEOUT_MS=10000
ARG VITE_FORCE_DEMO_MODE=false

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_API_TIMEOUT_MS=${VITE_API_TIMEOUT_MS}
ENV VITE_FORCE_DEMO_MODE=${VITE_FORCE_DEMO_MODE}

RUN npm run build


# Run the FastAPI backend and serve the built frontend from the same process.
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV FRONTEND_DIST_DIR=/app/frontend-dist

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r ./backend/requirements.txt

COPY backend/ ./backend/
COPY --from=frontend-build /app/frontend/dist ./frontend-dist/

WORKDIR /app/backend

EXPOSE 10000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
