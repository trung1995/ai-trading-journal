# Trading Journal — an AI coach that checks every trade against your plan

Log trades by voice. Each trade gets a background review against the trader's own plan, with quoted rules and cited knowledge-base sources.

- **Live:** https://ai-trading-journal-ruby.vercel.app — "Try the demo" opens a sandbox with sample data, no sign-up
- **Case study:** https://ai-trading-journal-ruby.vercel.app/case-study — problem, key decisions and trade-offs, eval numbers, costs

## Architecture

```mermaid
flowchart LR
  Web["Web<br/>Next.js · Vercel"] --> API["API<br/>Fastify · Railway"]
  API --> DB[("Supabase<br/>Postgres + pgvector<br/>Auth · Storage")]
  API --> Q[["Redis · BullMQ"]]
  Q --> W["Worker<br/>trade reviews<br/>KB indexing"]
  W --> DB
  API --> LLM["Claude Haiku<br/>coach · plan checks"]
  W --> LLM2["Claude Haiku · OpenAI<br/>reviews · embeddings"]
  API --> STT["OpenAI<br/>transcription"]
```

Trade review: facts by code (risk-reward, stop distance, day so far) → knowledge by search (pgvector) → one model call with a Zod-validated schema → the server verifies every plan reference and source id before saving.

## Repository

```
apps/api        Fastify API, BullMQ worker, Drizzle schema and migrations, evals
apps/web        Next.js app: landing, case study, diary, plan, coach
packages/shared Zod schemas and types shared by API and web
supabase        Local Supabase config for tests
```

## Run locally

Requirements: Node, pnpm, Docker, Supabase CLI.

```bash
pnpm install
docker compose up -d redis          # queue
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm --filter api db:migrate
pnpm dev                            # API + web
pnpm --filter api worker            # reviews and KB indexing
```

API variables: `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `REDIS_URL`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `WEB_ORIGIN`.
Web variables: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Sign-up is invite-only. Create a code with `pnpm --filter api exec tsx scripts/create-invite.ts`, or use the demo.

## Tests and evals

```bash
supabase start                      # local Postgres for tests
pnpm --filter api test              # 88 integration tests against a real Postgres
```

| Script (`apps/api/scripts`) | Measures |
|---|---|
| `retrieval-eval.ts` | Recall@k and MRR@3 of KB search on a golden set — see `apps/api/evals/retrieval/README.md` |
| `review-eval.ts` | Trade reviews on fixed cases |
| `stt-eval.ts` | Whether numbers and trading terms survive transcription (10 recordings) |

Latest retrieval result: recall@3 = 1.00, MRR@3 = 0.92 on 15 answerable queries (9 RU, 6 EN).

## Deploy

Web on Vercel. API, worker and Redis on Railway; GitHub Actions runs the tests before Railway deploys. A separate Supabase project for production.