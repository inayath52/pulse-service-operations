FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY data/ data/
COPY tests/ tests/
COPY --from=frontend /build/dist frontend/dist
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "backend.local:app", "--host", "0.0.0.0", "--port", "8000"]
