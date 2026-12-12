# SchedulerSync
Cornell Spring 2026 Class Project

SchedulerSync is a course-planning assistant for Cornell students. You tell it your major, the term you're planning, your credit limit, the courses you've already taken, and what kind of semester you want, and it suggests courses and builds draft schedules for you.

It's a classroom demo of a **"University Course Planning Agent"** concept, built with **React + TypeScript (Vite)** on the front end and **Python (FastAPI)** on the back end. The planner is deterministic: it follows built-in rules rather than calling an AI model. It uses Cornell-style sample data (including the Fall 2026 class roster) rather than a live connection to Cornell's systems, so treat its schedules as drafts, not official advising.

## What it does

- **Cornell preset:** starts from a rising-sophomore Information Science student focused on data science, which you can edit
- **Conversation-style planning:** describe the semester you want in plain language
- **Student snapshot:** major, concentration, term, completed courses, and progress on requirements
- **Ranked course recommendations** with badges showing how fast seats are likely to fill
- **Three draft schedule options** that check for time conflicts, prerequisites, and your credit cap
- **Weekly timetable view** of each schedule
- **"What if this class fills?" simulation** that re-plans instantly
- **Validation, confidence, and advisor-fallback panels** that show trade-offs and when to talk to an advisor
- **Transcript import:** paste text, upload a plain-text file, or (on a Mac) upload a screenshot or PDF
- **Solo and collaborative planning modes**
- **Saves your latest session** in your browser (local storage), so it's still there when you come back

## Project structure

```
backend/
  main.py              FastAPI app: planner logic, course catalog, API routes
  requirements.txt     Python dependencies
  tests/               Back-end tests
src/
  App.tsx              Main React app
  components/          Timetable, schedule cards, recommendations, degree audit
  constants/           Course catalog, requirements, Fall 2026 roster data
  utils/               Transcript parsing, browser storage, requirement helpers
  api/planner.ts       Front end's call to the back end
scripts/
  extract_transcript_text.jxa   macOS-only transcript text extraction
  scrape_cornell_roster.py      Helper for pulling roster data
```

## Requirements

- **Node.js 20 or newer** (comes with `npm`). Download the LTS version from [nodejs.org](https://nodejs.org/).
- **Python 3.10 or newer**

Check what you have:

```bash
node -v
python3 --version
```

## How to run it

The app has two parts that run at the same time, so you'll need **two terminal windows** (on a Mac, press ⌘ + T in Terminal for a new tab). Run every command from the project folder.

### 1. Start the back end (terminal 1)

First time only:

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
```

Then start it:

```bash
uvicorn backend.main:app --reload --port 8000
```

It's ready when you see `Application startup complete`. Leave this window open.

### 2. Start the website (terminal 2)

First time only:

```bash
npm install
```

Then start it:

```bash
npm run dev
```

When you see `Local: http://localhost:5173/`, open **http://localhost:5173** in your browser.

The website sends its `/api/*` requests through the Vite dev server to the back end at `http://127.0.0.1:8000`, which is why both need to be running.

### Next time

You only need the last step for each part:

- Terminal 1: `source .venv/bin/activate && uvicorn backend.main:app --reload --port 8000`
- Terminal 2: `npm run dev`

To stop the app, press **Ctrl + C** in each terminal.

## Troubleshooting

**"The planner API could not build a draft right now."**
The website can't reach the back end. Make sure terminal 1 is still running `uvicorn`. To check, open http://localhost:8000/api/health. It should show `{"status":"ok"}`. If the back end is running but you still see the message, look in terminal 1 for a red error or `Traceback` right after you click.

**`zsh: command not found: npm` (or `node`)**
Node.js isn't installed or your terminal can't find it. Install the LTS version from [nodejs.org](https://nodejs.org/), then open a **new** terminal window.

**`SyntaxError: Invalid regular expression: /\p{Surrogate}/` or other errors when running `npm run dev`**
Your Node.js is too old. Run `node -v`. If it's below 20, install the current LTS from nodejs.org. If you use Anaconda and `node -v` still shows an old version after installing, conda's copy is taking priority. Fix it for the current window with:

```bash
export PATH="/usr/local/bin:$PATH"
```

To make it permanent, run `echo 'export PATH="/usr/local/bin:$PATH"' >> ~/.zshrc` once.

**`Error [ERR_MODULE_NOT_FOUND]: Cannot find module .../node_modules/...`**
The installed packages are incomplete or damaged. Reinstall them:

```bash
rm -rf node_modules
npm install
```

This happens a lot when the project is inside an iCloud-synced folder (like Documents or Desktop on a Mac), because iCloud can move files in `node_modules` to the cloud. Keeping the project in a non-synced folder such as `~/Projects` avoids it.

**`source: no such file or directory: .venv/bin/activate`, or Python errors after moving the folder**
The Python environment is missing or still points at the folder's old location. Rebuild it:

```bash
python3 -m venv --clear .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

**`Address already in use` / port 8000 or 5173 is taken**
The app is probably already running in another terminal window. Close that window, or stop it with Ctrl + C. Vite will also offer a different port automatically; use the address it prints.

**Commands pasted, but nothing happens**
Each part needs its own terminal. If you paste the website commands into the window that's already running the back end, they won't run. Open a new tab (⌘ + T) instead.

**Transcript upload from a screenshot or PDF doesn't work**
That feature uses a macOS-only script. On Windows or Linux, use the paste box, a plain-text file, or manual entry.

**Page looks out of date after changes**
Your browser may be showing a cached copy. Hard-refresh with ⌘ + Shift + R (Mac) or Ctrl + Shift + R (Windows).

## Running the tests

```bash
npm test               # front-end tests
npm run test:backend   # back-end tests
npm run build          # checks that the production build works
```

## Notes

- No API keys or environment variables are needed. The planner uses built-in rules and Cornell-aligned sample course and requirement data.
- If you add an AI model later, keep its API key in a server-side `.env` file (already excluded by `.gitignore`), never in front-end code.
- To use different course data, start with the catalog in `backend/main.py` and the files in `src/constants/`.
- This is a planning aid, not a replacement for Cornell's registrar or your academic advisor.
