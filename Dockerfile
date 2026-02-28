################################
# BASE
# Image with main dependencies only
################################
FROM ghcr.io/astral-sh/uv:0.10-python3.14-trixie-slim AS builder-prod

ENV UV_LINK_MODE=copy \
    UV_CACHE_DIR="/root/.cache/uv"

WORKDIR /opt/pysetup

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --frozen --no-editable --no-dev


################################
# PRODUCTION DEPENDENCIES
# Install only production dependencies
################################
FROM python:3.14-slim-trixie AS production

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH="/app/src/" \
    PYSETUP_PATH="/opt/pysetup" \
    PATH="/opt/pysetup/.venv/bin:$PATH"

COPY --from=builder-prod /opt/pysetup /opt/pysetup

RUN apt-get update && apt-get install -y \
    --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

RUN groupadd -r appuser && useradd -r -g appuser appuser

WORKDIR /app

COPY --chown=appuser:appuser ./ .

USER appuser



################################
# DEVELOPMENT BUILDER
# Image with all dependencies (main + dev)
################################
FROM ghcr.io/astral-sh/uv:0.10-python3.14-trixie-slim AS builder-dev

ENV UV_LINK_MODE=copy \
    UV_CACHE_DIR="/root/.cache/uv"

WORKDIR /opt/pysetup

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --all-extras --no-install-project --locked --no-editable



################################
# DEVELOPMENT
# Runtime image with all dependencies (main + dev)
################################
FROM python:3.14-slim-trixie AS development

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH="/app/src/" \
    PYSETUP_PATH="/opt/pysetup" \
    PATH="/opt/pysetup/.venv/bin:$PATH"

COPY --from=builder-dev /opt/pysetup /opt/pysetup

RUN apt-get update && apt-get install -y \
    --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

WORKDIR /app

COPY ./ .
