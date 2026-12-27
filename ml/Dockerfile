FROM python:3.12.10-slim
WORKDIR /app
COPY ml/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY ml ml
COPY vendor/mir vendor/mir
CMD ["python","-m","uvicorn","ml.app:app","--host","0.0.0.0","--port","18083"]
