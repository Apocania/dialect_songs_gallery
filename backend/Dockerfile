FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY backend ./backend
COPY pipeline ./pipeline
COPY scripts ./scripts
COPY frontend/public/content ./frontend/public/content
RUN pip install --no-cache-dir uv==0.13.8 && uv sync --frozen --all-packages --no-dev
ENV PATH="/app/.venv/bin:$PATH"
RUN useradd --uid 10001 --create-home appuser && mkdir -p storage/audio storage/images storage/features && chown -R appuser:appuser storage
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
