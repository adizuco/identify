FROM python:3.11-slim

# OpenCV + dlib build uchun system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    cmake \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependencies avval o'rnatiladi (cache uchun)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Backend kodlarini nusxalash
COPY backend/ .

# Faces papkasi
RUN mkdir -p /app/faces

CMD ["python", "bot.py"]
