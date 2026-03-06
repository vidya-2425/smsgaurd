# SMSGuard

Full-stack SMS fraud detection system with a React (Vite) frontend and a FastAPI + scikit-learn backend.

## Backend (FastAPI)

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The API exposes:

- `GET /health` – simple health check
- `POST /analyze` – analyze a single message: `{ "message": "..." }`
- `POST /analyze/bulk` – upload CSV file under `file` field

## Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in the browser. Set `VITE_API_BASE` if your backend is not on `http://localhost:8000`.

