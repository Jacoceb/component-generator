# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Code Style

- Use comments sparingly. Only comment complex code.

## Commands

```bash
# First-time setup (install deps + generate Prisma client + run migrations)
npm run setup

# Development server (Next.js with Turbopack)
npm run dev

# Development server in daemon mode (writes output to logs.txt)
npm run dev:daemon

# Build
npm run build

# Lint
npm run lint

# Run all tests
npm test

# Run a single test file
npx vitest run src/lib/__tests__/file-system.test.ts

# Reset database
npm run db:reset
```

## Environment

- `ANTHROPIC_API_KEY` — optional. Without it, a `MockLanguageModel` is used that returns static code.
- `JWT_SECRET` — optional. Falls back to `"development-secret-key"` in dev.

## Architecture

### Core Data Flow

1. User sends a message in the chat UI
2. `POST /api/chat` receives the messages + serialized VirtualFileSystem state
3. `streamText` (Vercel AI SDK) calls the LLM with two tools: `str_replace_editor` and `file_manager`
4. The LLM calls those tools to create/edit/delete files in the server-side `VirtualFileSystem`
5. Tool call results stream back to the client
6. `FileSystemContext` (`handleToolCall`) applies the same mutations to the client-side `VirtualFileSystem`
7. `PreviewFrame` watches `refreshTrigger`, transforms files via `@babel/standalone`, generates browser-compatible import maps with blob URLs, and injects the result into a sandboxed `<iframe>` via `srcdoc`

### Key Modules

- **`src/lib/file-system.ts`** — `VirtualFileSystem` class: in-memory file tree with CRUD, serialize/deserialize. All generated code lives here, nothing is written to disk.
- **`src/lib/transform/jsx-transformer.ts`** — Transforms JSX/TSX files with Babel, builds ES module import maps (local files → blob URLs, third-party packages → `esm.sh`), and generates the full preview HTML document including an inline React error boundary.
- **`src/lib/provider.ts`** — Returns either the real `anthropic("claude-haiku-4-5")` model or `MockLanguageModel` when no API key is set. Change the `MODEL` constant here to switch Claude models.
- **`src/lib/contexts/file-system-context.tsx`** — React context wrapping `VirtualFileSystem`. `handleToolCall` dispatches `str_replace_editor` and `file_manager` tool calls to mutate VFS state and trigger preview refresh.
- **`src/lib/contexts/chat-context.tsx`** — Manages chat message state and streams from the API.
- **`src/lib/prompts/generation.tsx`** — System prompt for component generation.
- **`src/lib/tools/`** — Server-side tool builders (`str-replace.ts`, `file-manager.ts`) that wrap `VirtualFileSystem` methods for Vercel AI SDK's tool interface.
- **`src/lib/auth.ts`** — JWT sessions via `jose`, stored in httpOnly cookies.
- **`src/app/api/chat/route.ts`** — The only API route. Reconstructs `VirtualFileSystem` from the request body, streams LLM responses, and persists to the database on finish for authenticated users.
- **`src/actions/`** — Next.js Server Actions for project CRUD (`create-project`, `get-project`, `get-projects`).

### Database

The schema is defined in `prisma/schema.prisma` — reference it whenever you need to understand the structure of data stored in the database.

Prisma with SQLite (`prisma/dev.db`). Two models:
- `User` — email + bcrypt-hashed password
- `Project` — belongs to optional `User`, stores `messages` (JSON string) and `data` (serialized VirtualFileSystem JSON)

Prisma client is generated to `src/generated/prisma`.

### Preview Entry Point Resolution

`PreviewFrame` looks for entry points in order: `/App.jsx`, `/App.tsx`, `/index.jsx`, `/index.tsx`, `/src/App.jsx`, `/src/App.tsx`, then falls back to the first `.jsx`/`.tsx` file found.

### Testing

Vitest with jsdom + React Testing Library. Tests live in `__tests__/` subdirectories next to the code they test.

### Generation Constraints (LLM-generated code)

The system prompt (`src/lib/prompts/generation.tsx`) enforces these rules on generated code:
- All local imports must use the `@/` alias (e.g., `@/components/Button`) — never relative paths
- Tailwind CSS classes only; no hardcoded CSS or `<style>` tags
- Only `.jsx`/`.tsx` files; `/App.jsx` is always the entry point
- CSS imports in JS files are stripped out by the transformer and injected as a single `<style>` block

### Node.js Compatibility

A `node-compat.cjs` shim is required for Node.js 25+. It deletes global `localStorage`/`sessionStorage` so SSR guards (`typeof window === "undefined"`) work correctly. The `dev` and `build` scripts already include it via `NODE_OPTIONS='--require ./node-compat.cjs'`.

### Anonymous Work Tracking

`src/lib/anon-work-tracker.ts` stores unauthenticated user progress in `sessionStorage` (not `localStorage`) under keys `uigen_has_anon_work` and `uigen_anon_data`. This data is lost when the browser tab is closed.

### MockLanguageModel

When no `ANTHROPIC_API_KEY` is set, `src/lib/provider.ts` returns a `MockLanguageModel` that runs a hard-coded 4-step tool sequence (create `/App.jsx` → create a component → enhance styling → finish). The real API uses `maxSteps: 40`. The mock detects component type from prompt keywords: `"form"` → ContactForm, `"card"` → Card, default → Counter.

The `undo_edit` command in `str_replace_editor` is not implemented; use `str_replace` to revert changes manually.
