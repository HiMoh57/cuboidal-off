FROM python:3.11-slim

# Prevent Python from writing pyc files to disk and disable stdout buffering
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app

WORKDIR /app

# Install system dependencies (curl for health check)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install dependencies
COPY engine/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy engine application code
COPY engine/ ./engine/

# Expose default port
EXPOSE 8420

# Run FastAPI engine with Uvicorn (uses PORT env variable injected by Railway/Azure or defaults to 8420)
CMD ["sh", "-c", "uvicorn engine.main:app --host 0.0.0.0 --port ${PORT:-8420}"]
