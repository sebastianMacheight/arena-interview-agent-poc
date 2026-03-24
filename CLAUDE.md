# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Frontend (Next.js)

```bash
npm run dev      # Start dev server (default port 3000)
npm run build    # Production build
npm run start    # Start production server
```

### Backend (Python/FastAPI)

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000   # Dev server on port 8000
```

No test or lint scripts are configured yet.

## Architecture

This project has two services:

- **Frontend**: Next.js 16 / React 19 proof-of-concept using the [Vercel AI SDK](https://sdk.vercel.ai/) with Anthropic as the model provider.
- **Backend**: Python FastAPI service using [pydantic-ai](https://ai.pydantic.dev/) with Anthropic as the model provider, exposing a Vercel AI SDK-compatible streaming endpoint.

### Frontend request flow

1. The user navigates to `/interview` (`src/app/interview/page.tsx`), which auto-sends "Start the interview" via `useChat` from `@ai-sdk/react`.
2. `useChat` streams to `POST /api/chat` (`src/app/api/chat/route.ts`), which calls `streamText` with `claude-sonnet-4-6`, the system prompt, and the tool set. Max 6 agentic steps (`stopWhen: stepCountIs(6)`).
3. The model drives the session via four tools defined in `src/lib/tools.ts`:
   - `initiate_session` — creates an in-memory session keyed by `session_id`
   - `get_next_question` — returns questions sequentially; signals `done: true` when exhausted
   - `submit_question_answer` — records the candidate's answer (currently stubs to console.log)
   - `close_session` — cleans up the in-memory counter
4. The system prompt in `src/lib/prompts.ts` enforces strict tool-calling protocol so the model never invents questions.

### Backend architecture

The Python backend (`backend/`) is a FastAPI app that mirrors the same agent logic using pydantic-ai:

- `app/main.py` — FastAPI app with CORS middleware; exposes `POST /chat` via `VercelAIAdapter` for Vercel AI SDK compatibility.
- `app/agent.py` — pydantic-ai `Agent` with `claude-sonnet-4-6` and the same four tools (`initiate_session`, `get_next_question`, `submit_question_answer`, `close_session`).
- `app/session_store.py` — `SessionStore` class holding in-memory question counters (mirrors the TypeScript `Map` pattern). Generates unique `session-<8hex>` IDs per session.

The backend serves as a drop-in replacement for the Next.js API route — the frontend can point `useChat` at `http://localhost:8000/chat` instead.

### Key design notes

- **In-memory state**: Both the frontend `questionCounters` (`tools.ts`) and the backend `SessionStore` (`session_store.py`) are process-scoped. They reset on server restart.
- **Stub questions**: The four hardcoded questions in both `tools.ts` and `session_store.py` are placeholders. The intent is to replace `submit_question_answer` and `get_next_question` with real API calls.
- **No auth/env setup**: Both services require `ANTHROPIC_API_KEY`. The backend loads it from `.env.local` at the project root via `python-dotenv`.

## Environment

Set before running:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

Or add to `.env.local` at the project root (the backend reads this automatically).
