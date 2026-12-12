# SPEC.md

## Product Summary
Build a polished single-page web app titled **SchedulerSync**.

SchedulerSync is a university course-planning agent that helps a student turn semester goals into draft schedules. The user provides a major, term, credit cap, completed courses, planning preferences, and a freeform request. The app responds with ranked course recommendations, multiple schedule options, and a weekly timetable view.

This draft should feel like an intentional course-planning studio rather than a generic form.

## Scope
Implement:

- a Vite + React + TypeScript frontend
- plain CSS styling
- a FastAPI backend in `backend/main.py`
- a conversation-oriented interface
- sample Cornell-style course catalog data for the draft
- prerequisite-aware recommendation logic
- multiple schedule options with conflict checking
- a timetable visualization
- local browser persistence for the latest draft session

Do not implement:

- authentication
- database persistence
- live Cornell integrations
- degree audit completeness
- payment, admin, or analytics features

## Core User Story
The user opens the app, describes what kind of semester they want, and gets a set of draft schedules that respect time constraints, credit load, and interests.

## Experience Goals
The app should communicate:

- this is a planning assistant, not a registrar replacement
- schedules are drafts that can be refined
- constraints and trade-offs are visible
- the interface works well on laptop and mobile screens

## Page Structure
Create a single-page layout with:

- a strong hero introducing SchedulerSync
- a left-side planning workspace for student inputs and conversation
- a right-side dashboard for recommendations and schedule options
- a lower timetable section for the selected option

### Planner Inputs
Include:

- major selector
- term selector
- credit cap selector
- completed-course toggles
- planning-preference toggles
- a freeform semester request textarea
- starter prompt buttons

### Conversation Surface
The conversation panel should:

- show planner and user messages
- show a visible loading state
- allow repeated follow-up requests
- keep the latest session in local storage

### Recommendation Dashboard
Show:

- a planner summary
- detected priorities
- ranked course recommendations
- at least three schedule options

### Timetable
The selected option should render in a weekly view with day/time placement.

## Backend Behavior
Implement:

- `GET /api/health`
- `POST /api/plan`

`POST /api/plan` should accept a student profile, message history, and the latest user request.

The backend should:

- use sample Cornell-style catalog data
- score courses against major fit and stated preferences
- check prerequisites
- avoid time conflicts within each option
- respect the credit cap
- generate multiple schedule directions with different trade-offs

The backend does not need an LLM for this draft. Deterministic logic is acceptable and preferred for offline usability.

## Data Notes
The seeded catalog should be framed as sample Cornell-style data, not as official live registrar data.

If real Cornell sample data is provided later, the app should be easy to adapt without changing the product shape.

## Testing Expectations
Include:

- frontend tests for the main submission flow
- frontend or utility tests for persistence behavior
- backend tests for core planning logic

## Acceptance Criteria
The spec is satisfied when:

- the app clearly presents SchedulerSync as a course-planning agent
- a user can describe a semester and receive draft schedules
- recommendations and schedule options respond to the student profile
- schedules stay within the credit cap and avoid obvious conflicts
- the selected option renders in a timetable view
- the implementation runs locally without external services
