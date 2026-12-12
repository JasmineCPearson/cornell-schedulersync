# SchedulerSync

SchedulerSync is a classroom-demo Vite + React + FastAPI app for the **"University Course Planning Agent"** concept.

The current implementation is intentionally demo-friendly:

- Cornell-oriented rising-sophomore preset for Information Science + data science planning
- solo and collaborative planning modes
- conversation-first planning interface
- structured student snapshot with major, concentration, term, completed courses, and requirement progress
- deterministic FastAPI planner in `backend/main.py`
- Cornell-aligned sample course and requirement data
- ranked course recommendations with seat-pressure badges
- three draft schedule options
- validator, confidence, and advisor fallback panels
- course-fill simulation with instant replanning
- weekly timetable view
- local browser persistence for the latest planning session

## Local Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer (includes `npm`)
- Python 3.10 or newer

Run the backend and frontend in **two separate terminal windows**.

### 1. Backend (terminal 1)

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend (terminal 2)

```bash
npm install
npm run dev
```

Then open http://localhost:5173. The Vite dev server proxies `/api/*` to the backend at `http://127.0.0.1:8000`, so keep both running.

## Checks

```bash
npm test
npm run build
npm run test:backend
```

## Notes

- No environment variables are required for the current deterministic draft.
- If you later add a live model layer, keep the API key in a server-side environment variable rather than browser code.
- Transcript import from screenshots/PDFs uses a macOS-only script (`scripts/extract_transcript_text.jxa`). On other systems, use the plain-text paste box or manual entry.
- The planner currently uses Cornell-aligned sample data rather than a live Cornell registrar or degree-audit feed.
- If you provide Cornell sample data later, the easiest place to swap it in is the catalog definition in `backend/main.py`.
