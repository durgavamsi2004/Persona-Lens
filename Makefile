setup: ; pip install -r backend/requirements.txt pytest httpx && python -m playwright install chromium && cd frontend && npm install
build: ; cd frontend && npm run build
run: build ; uvicorn backend.app.main:app --port 8000
test: ; python -m pytest backend/tests -q
