# CodeSense AI — Frontend

React + TypeScript + Vite frontend for **CodeSense AI**, a RAG code assistant for
public GitHub repositories. The UI indexes repositories through the Spring Boot
backend and chats about their source code with Markdown answers, file-path
citations, and highlighted code blocks.

## Tech stack

- React 19, TypeScript, Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- `lucide-react` icons (with a small inline GitHub mark)
- `react-markdown` + `remark-gfm` for assistant answers
- `highlight.js` (core build with explicit language registration) for fenced code blocks
- Oxlint for linting

## Requirements

- Node.js 20.19+ (or 22.12+)
- The CodeSense Spring Boot backend running at `http://localhost:8080`
  (see `../codesense-backend`). The backend allows CORS from
  `http://localhost:5173`, so the dev server is pinned to that port.

## Getting started

```bash
cd codesense-frontend
npm install
cp .env.example .env    # optional — defaults already target http://localhost:8080
npm run dev             # http://localhost:5173
```

Useful scripts:

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on `http://localhost:5173` (strict port) |
| `npm run build` | Type-check and build production assets into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run Oxlint |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080` | Base URL of the CodeSense backend (read from `.env` via `import.meta.env`). |

## Backend API used

| Action | Request |
| --- | --- |
| List repositories | `GET /api/repos` → `RepositoryInfo[]` |
| Index a repository | `POST /api/repos/index` body `{ "githubUrl": "https://github.com/owner/repo" }` → `RepositoryInfo` (synchronous, 10–60+ s) |
| Ask a question | `GET /api/chat?repoName=&question=&chatId=` → `ChatResponse` |

All requests go through `src/api/client.ts`, which sets `credentials: "include"`
(ready for future cookie-based OAuth2 sessions), parses Spring Boot error
payloads into readable `ApiError`s, and resolves paths against `VITE_API_BASE_URL`.
UI components only call the typed functions in `src/api/codesenseApi.ts`; the chat
endpoint is isolated there so switching it from GET to POST (or streaming) later
touches one function.

## What's in the UI

- **Sidebar** — brand, **New Chat**, **Index Repository** form with GitHub URL
  validation and a rotating progress panel for the long synchronous indexing
  call, repository list with `READY` / `INDEXING` / `FAILED` badges, and a footer
  slot reserved for GitHub sign-in / profile. Fixed on desktop; an off-canvas
  drawer with backdrop and `Escape`-to-close on smaller screens.
- **Chat header** — active repository, GitHub source link, status badge, current
  session short ID, and mobile New Chat / menu controls.
- **Conversation area** — auto-scrolling thread with plain-text user messages and
  Markdown assistant answers (GFM tables, task lists, inline code, code blocks
  with syntax highlighting and one-click Copy). Empty states adapt to context:
  starter prompt cards for a `READY` repo, onboarding steps when no repositories
  exist yet, guidance when nothing is chatable, and a dedicated offline screen.
- **Composer** — auto-growing textarea (Enter sends, Shift+Enter adds a newline),
  disabled with an explanatory reason when no `READY` repository is active or
  while a response is pending. A `chatId` is generated per conversation with
  `crypto.randomUUID()`; New Chat and switching repositories start a fresh
  session and abort any in-flight request.
- **Failure handling** — inline indexing errors, dismissible/retryable error
  banners for offline or HTTP failures, and repository list refresh after
  indexing so newly `FAILED` entries surface immediately.

## Project structure

```text
src/
  api/
    client.ts          # fetch wrapper, base URL, ApiError, Spring error parsing
    codesenseApi.ts    # typed endpoint functions (only place that calls the API)
  components/
    Sidebar.tsx        # drawer + repo list + indexing form
    IndexRepoForm.tsx  # URL validation, submit progress, inline errors/success
    ChatHeader.tsx     # active repository bar + session pill
    MessageList.tsx    # auto-scroll thread, starter prompts, empty/offline states
    MarkdownRenderer.tsx / CodeBlock.tsx  # Markdown, hljs, copy button
    ChatInput.tsx      # auto-growing composer
    ErrorBanner.tsx, StatusBadge.tsx, Logo.tsx, GithubIcon.tsx
  hooks/
    useRepositories.ts # list load/refresh/error state
    useChatSession.ts  # chatId lifecycle, messages reducer, abort + retry
  lib/                 # GitHub URL validation/normalization, time formatting, hljs setup
  types/               # API and chat message contracts
  index.css            # Tailwind v4 entry, theme tokens, Markdown/hljs styles
```

### Designed for what's next

- **GitHub OAuth2** — every request already sends cookies; the sidebar footer has a
  reserved profile slot.
- **Persistent chat history** — messages are plain objects in a reducer, so loading
  history from PostgreSQL can be added as another reducer action / endpoint call.
- **Delete & re-index** — repository mutations belong in `useRepositories` and
  `codesenseApi.ts` without changing presentational components.
