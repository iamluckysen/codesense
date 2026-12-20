# CodeSense AI

A local-first, RAG-powered AI code assistant that indexes public GitHub repositories and private local folders into PostgreSQL (`pgvector`), answering codebase questions with file citations and persistent chat history.

---

## Features

* **GitHub & Local Folder Indexing:** Index public GitHub repositories via URL or private projects directly from your local filesystem—no OAuth setup required.
* **Safe Local Scanning:** Automatically skips secrets (`.env*`, `.pem`, `.key`, lockfiles) and heavy build directories (`node_modules`, `.git`, `build`, `target`, `dist`, `.venv`).
* **RAG with File Citations:** Chunks source code into ~400-token segments tagged with `repo_name` and `file_path`, embeds them locally with Ollama, and generates answers via Groq.
* **PostgreSQL Chat Persistence:** Uses a two-layer storage model—Spring AI's `JdbcSessionRepository` for LLM turn memory and a JPA `chat_sessions` table for fast sidebar history.
* **Full Repository Lifecycle:** Re-index repositories with clean vector replacement, or delete a repository to wipe its `pgvector` chunks, chat sessions, and metadata in one click.
* **Modern Dual-Theme UI:** React 19 interface featuring Light/Dark mode (`localStorage` persisted), a collapsible and resizable sidebar (`220px`–`480px`), and syntax-highlighted Markdown responses.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot, Spring AI 2.1, Gradle |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| **Database & Vector Store** | PostgreSQL 17 + `pgvector` (Docker) |
| **Embeddings (Local)** | Ollama (`nomic-embed-text`) |
| **LLM Inference** | Groq (`openai/gpt-oss-120b`) |

---

## Monorepo Structure

* **`codesense-backend/`** — Spring Boot REST API, RAG pipeline, GitHub/local indexer, and PostgreSQL persistence (`http://localhost:8080`)
* **`codesense-frontend/`** — React + Vite single-page application (`http://localhost:5173`)

---

## Prerequisites

* **Java 21** and **Node.js 20+**
* **Docker** (for PostgreSQL 17 + `pgvector`)
* **Ollama** running locally with the embedding model pulled:
  ```bash
  ollama pull nomic-embed-text
  ```
* **Groq API Key** from [console.groq.com](https://console.groq.com) *(Note: Groq may block VPN exit nodes with HTTP `403`; disable VPN during local development if needed.)*

---

## Getting Started

### 1. Clone the Repository
```bash
git clone [https://github.com/](https://github.com/)<your-github-username>/codesense.git
cd codesense
```

### 2. Start PostgreSQL (`pgvector`)
Make sure your PostgreSQL 17 container with the `pgvector` extension (`codesense-db`) is running on port `5432`:
```bash
docker run -d \
  --name codesense-db \
  -e POSTGRES_DB=codesense \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  pgvector/pgvector:pg17
```

### 3. Configure Environment Variables
Create a `.env` file inside `codesense-backend/` (see `.env.example` for reference):
```env
GROQ_API_KEY=your_groq_api_key_here
DB_URL=jdbc:postgresql://localhost:5432/codesense
DB_USERNAME=postgres
DB_PASSWORD=postgres
```

### 4. Run the Backend
```bash
cd codesense-backend
./gradlew bootRun      # macOS / Linux
.\gradlew.bat bootRun  # Windows
```
The API starts on `http://localhost:8080`.

### 5. Run the Frontend
In a separate terminal:
```bash
cd codesense-frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Reference

| Method & Endpoint | Description | Request Body / Params |
| :--- | :--- | :--- |
| `POST /api/repos/index` | Index or re-index a public GitHub repo | `{ "githubUrl": "https://github.com/owner/repo" }` |
| `POST /api/repos/index-local` | Index or re-index a local folder | `{ "localPath": "C:/path/to/repo", "repoName": "" }` |
| `GET /api/repos` | List all indexed repositories and statuses | — |
| `DELETE /api/repos/{repoName}` | Delete repo metadata, `pgvector` chunks, and chats | `204 No Content` |
| `POST /api/chat` | Ask a question against an indexed repo | `{ "repoName": "...", "question": "...", "chatId": "..." }` |
| `GET /api/chat/sessions` | List saved chat sessions (newest first) | `?repoName=<name>` |
| `GET /api/chat/sessions/{chatId}/messages` | Fetch message history for a chat session | — |
| `DELETE /api/chat/sessions/{chatId}` | Delete a single chat session and its memory | `204 No Content` |

---

## Roadmap

* [ ] Clickable source citation chips with code chunk previews
* [ ] Hybrid Search combining `pgvector` similarity with PostgreSQL `tsvector` keyword search
* [ ] Live model switcher (Cloud Groq ↔ 100% offline local Ollama)
* [ ] Token-by-token streaming responses via SSE