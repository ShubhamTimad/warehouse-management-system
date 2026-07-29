FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app/backend

RUN apt-get update && apt-get install -y build-essential curl && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY backend ./backend
COPY scripts ./scripts
COPY create_superuser.py ./create_superuser.py

RUN chmod +x /app/backend/docker-entrypoint.sh

EXPOSE 9006

ENTRYPOINT ["/app/backend/docker-entrypoint.sh"]
