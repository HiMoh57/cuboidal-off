FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy engine directory contents under /app/engine to preserve package structure
COPY . ./engine/

EXPOSE 80

CMD ["sh", "-c", "uvicorn engine.main:app --host 0.0.0.0 --port ${PORT:-80}"]
