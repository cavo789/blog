FROM python:3.14-slim

WORKDIR /app

RUN pip install --no-cache-dir fastapi==0.169.1 uvicorn==0.58.0

COPY main.py .

RUN useradd --create-home app && mkdir covers && echo "A nice cover" > covers/dune.txt

USER app

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
