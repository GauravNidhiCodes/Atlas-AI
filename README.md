# Atlas — AI Agent Platform

A production-grade foundation for building, deploying, and managing AI agents with memory, tools, and transparent reasoning.

## Stack

- **Next.js 16** — App Router, Server Components, streaming
- **React 19** + **TypeScript**
- **Tailwind CSS 4** — dark-first design system
- **Prisma** + **PostgreSQL** — database-first schema (SQLite-compatible patterns)
- **OpenAI SDK** — provider abstraction for Claude/Gemini later
- **Framer Motion** — tasteful micro-interactions
- **Zustand** — client state (chat, sidebar, playground)
- **React Hook Form** + **Zod** — validated forms
- **shadcn/ui** patterns — composable UI primitives

## Getting started

### Prerequisites

- Node.js 20+
- PostgreSQL database

### Setup

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env

# Initialize database and seed demo account
npm run db:setup
```

Demo credentials (development):

- Email: `admin@atlas.dev`
- Password: `Atlas@123`

```bash
# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, and build your first agent.

## Architecture (Phase 2)

```
src/
├── app/api/                # Thin route handlers (validate → service → respond)
├── repositories/           # Data access layer (Prisma queries)
├── services/               # Business logic
├── validators/             # Zod schemas for all inputs
├── components/             # UI (unchanged from Phase 1)
└── lib/
    ├── api/                # Response envelope, parseBody, rate limiting
    ├── errors/             # AppError, ValidationError, etc.
    ├── logging/            # Structured logs + activity audit trail
    ├── ai/                 # Provider abstraction, tools, agent loop
    ├── auth/               # Sessions + cookies
    └── db/                 # Prisma client
```

### API response envelope

All endpoints return:

```json
{ "success": true, "data": { ... } }
{ "success": false, "error": { "code": "...", "message": "..." } }
```

### Database models

User, Session, APIKey, Agent, Conversation, Message, Memory, KnowledgeFile, Tool, ToolExecution, AgentStep, ActivityLog

Agents support soft delete (`deletedAt`), archive (`archivedAt`), duplicate, search, filter, and pagination.

### Seed data

`npm run db:seed` creates:

- 1 demo user (`admin@atlas.dev` / `Atlas@123`)
- 3 agents, 10 conversations, 40 messages, 20 memories
- 15 activity logs, 8 registered tools

## Architecture (Phase 1)

### Tool Registry

Tools are independently pluggable. Register a new tool:

```typescript
import { registerTool } from "@/lib/ai/tools";

registerTool({
  name: "my_tool",
  description: "Does something useful",
  category: "utility",
  inputSchema: z.object({ query: z.string() }),
  async execute(input, context) {
    return { success: true, output: result, durationMs: 0 };
  },
});
```

Placeholder tools included: calculator, web_search, browser, weather, email, calendar, code_executor, filesystem.

### Agent Loop

Every response flows through visible steps:

1. **Think** — Analyze request and context
2. **Plan** — Formulate approach
3. **Choose tool** — Select tool if needed
4. **Execute** — Run the tool
5. **Observe** — Process results
6. **Respond** — Generate final response

Steps stream to the client via Server-Sent Events.

### AI Providers

Provider abstraction in `src/lib/ai/providers/`. OpenAI is implemented; add Anthropic or Google by implementing the `AIProvider` interface and registering in the factory.

## Database schema

- **User** / **Session** — Authentication
- **Agent** — Agent configuration (prompt, model, personality)
- **Conversation** / **Message** — Chat history
- **Memory** — Long-term, pinned, conversation memories
- **KnowledgeFile** — Document uploads (placeholder)
- **AgentStep** — Reasoning step persistence
- **ToolExecution** — Tool call audit log

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npx prisma studio` | Open database GUI |
| `npx prisma migrate dev` | Run migrations |

## Phase 1 scope

This foundation includes:

- [x] SaaS shell with sidebar, auth, settings
- [x] Agent CRUD with full configuration
- [x] Streaming chat with reasoning timeline
- [x] Tool registry architecture (8 placeholder tools)
- [x] Agent loop with SSE streaming
- [x] Memory page with search, timeline, stats
- [x] Agent playground with metrics
- [x] Analytics dashboard

Not yet implemented (future phases):

- Live tool integrations
- Knowledge file upload and RAG
- Knowledge graph visualization
- Multi-provider model routing
- Team workspaces and billing

## License

Private — All rights reserved.
