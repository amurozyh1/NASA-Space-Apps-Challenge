# syntax=docker/dockerfile:1

# Backend (FastAPI) + Pipeline (shared image)
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# System packages for building scientific wheels (h5py/netCDF4)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    gcc \
    g++ \
    libhdf5-dev \
    libnetcdf-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements first for better caching
COPY backend-fastapi/requirements.txt /app/backend-fastapi/requirements.txt
COPY pipeline/requirements.txt /app/pipeline/requirements.txt

# Install backend + pipeline deps
RUN pip install --upgrade pip \
    && pip install -r /app/backend-fastapi/requirements.txt \
    && pip install -r /app/pipeline/requirements.txt

# Copy application code
COPY backend-fastapi /app/backend-fastapi
COPY pipeline /app/pipeline

# Default: run API service
WORKDIR /app/backend-fastapi

# ✅ Cloud Run expects the container to listen on $PORT (default 8080)
EXPOSE 8080

# ✅ Use the environment variable dynamically
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
