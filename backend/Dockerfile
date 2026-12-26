FROM python:3.12-slim
ARG INSTALL_LOCAL=false
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 HF_HOME=/home/app/.cache/huggingface
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt requirements-local.txt ./
RUN if [ "$INSTALL_LOCAL" = "true" ]; then \
      pip install --index-url https://download.pytorch.org/whl/cpu torch && pip install -r requirements-local.txt; \
    else pip install -r requirements.txt; fi
RUN useradd --create-home app
COPY app ./app
USER app
EXPOSE 8000
CMD ["sh","-c","exec python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --no-proxy-headers"]
