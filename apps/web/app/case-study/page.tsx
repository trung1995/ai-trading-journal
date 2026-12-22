import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TryDemoButton } from '@/components/TryDemoButton';
import { cn } from '@/lib/utils';
import reviewShot from '@/public/landing/review.png';

export const metadata: Metadata = {
  title: 'Case study — Trading Journal',
  description:
    'How the AI trade review works: background jobs, plan-first retrieval with server-checked sources, coach tools by consequence, and capped AI costs.',
};

type Decision = { title: string; decision: string; why: string; tradeOff: string };

const DECISIONS: Decision[] = [
  {
    title: 'Trade review runs as a background job',
    decision:
      'Asking for a review only enqueues a job, and the request returns at once. A BullMQ worker builds the review: search queries, embeddings, retrieval, one model call, checks.',
    why: 'A review takes several seconds and depends on two AI providers that can fail. Holding an HTTP request open that long is fragile: a phone that drops the connection loses a result that is already paid for, and a provider error needs retries. The queue retries 4 times with exponential backoff, and the job id is derived from the entry, so a retry or a double click never creates a second review.',
    tradeOff:
      'Redis and a worker process to run and pay for. The UI polls until the review is ready, so it appears a few seconds after the trade.',
  },
  {
    title: 'The plan outranks the knowledge base, and the server checks every source',
    decision:
      'A violation may only cite a section of the trader’s own plan. Advice must cite a knowledge-base chunk that was actually sent to the model. The server verifies both after the call.',
    why: 'The trader’s plan is the rule; the knowledge base is general advice. A model can invent a rule or cite a source it never saw. A violation without a real plan section is removed, advice without a valid source is dropped, and the verdict cannot say “violation” unless a verified violation remains.',
    tradeOff:
      'Sometimes a useful tip disappears because the model cited the wrong id. I prefer no advice to unsupported advice.',
  },
  {
    title: 'Coach tools are split by their consequences',
    decision:
      'Tools that write (log a trade, change the plan) only propose a card the trader must accept. The read tool for statistics runs immediately on the server.',
    why: 'Voice input can mishear a number, and a wrong stop in the journal breaks every later review. Reads have no side effects, so they need no confirmation. The statistics tool runs SQL aggregates; the user id and time zone come from the verified token, never from the model’s arguments.',
    tradeOff: 'One extra click for every entry logged through the coach.',
  },
  {
    title: 'AI budget: a check before each call, not a reservation',
    decision:
      'Every model call first checks the account’s spending against its limit, then records the real cost. Money is stored as integer micro-dollars.',
    why: 'The price of a call is known only after it finishes. A reservation needs a token estimate and a refund step. With a $0.50 budget per tester and calls that cost fractions of a cent, a simple pre-check is enough. Demo sandboxes get $0.05 each, and all demos share a $2 daily cap.',
    tradeOff: 'An account can overshoot its limit by about one call, or a few if they run in parallel.',
  },
];

type Metric = { label: string; r1: string; r3: string; mrr: string };

const RETRIEVAL: Metric[] = [
  { label: 'All queries (15)', r1: '0.87', r3: '1.00', mrr: '0.92' },
  { label: 'Russian (9)', r1: '0.78', r3: '1.00', mrr: '0.87' },
  { label: 'English (6)', r1: '1.00', r3: '1.00', mrr: '1.00' },
];

const COSTS = [
  { item: 'Coach reply', value: '≈ $0.0002', note: 'Claude Haiku with a cached system prompt' },
  { item: 'Trade review', value: '≈ $0.0006–0.0012', note: 'query rewrite + review; depends on the advice' },
  { item: 'Budget per tester', value: '$0.50', note: 'about 2,500 coach replies' },
  { item: 'Demo sandbox', value: '$0.05', note: 'plus a $2 daily cap shared by all demos' },
];

const NEXT = [
  'Put the prompt version into the review cache key, so a prompt change regenerates old reviews.',
  'Stream review progress instead of polling.',
  'Grow the golden set with real voice queries, where query rewriting should start to matter.',
  'Write reviews in the language chosen in settings.',
  'Turn a demo sandbox into a permanent account, and add a CAPTCHA to the demo.',
];

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-4', className)}>
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Box({ title, text, className }: { title: string; text: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-xl border border-border bg-card p-4', className)}>
      <span className="font-semibold">{title}</span>
      <span className="text-sm text-muted-foreground">{text}</span>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden className="self-center text-center text-muted-foreground">
      <span className="md:hidden">↓</span>
      <span className="hidden md:inline">→</span>
    </span>
  );
}

export default function CaseStudy() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Trading Journal
        </Link>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-14 px-5 pt-6 pb-20 leading-relaxed">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">Case study · Trung Ngo · December 2026</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            An AI coach that checks every trade against the trader’s own plan
          </h1>
          <p className="text-lg text-pretty text-muted-foreground">
            A trading journal where trades are logged by voice and every trade gets a review grounded in the
            trader’s plan and a knowledge base, with each claim traced to its source.
          </p>
          <div className="flex flex-wrap items-start gap-3 pt-2">
            <TryDemoButton />
          </div>
        </div>

        <Section title="In 30 seconds">
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Log trades by voice or text; the coach fills a card, the trader accepts it.</li>
            <li>Any trade can be reviewed against the plan in the background, with quoted rules and cited sources.</li>
            <li>Retrieval eval on a golden set: recall@3 = 1.00, MRR@3 = 0.92.</li>
            <li>AI cost is capped per account; a coach reply costs about $0.0002.</li>
            <li>Next.js · Fastify · BullMQ/Redis · Supabase (Postgres, pgvector, Auth) · Vercel AI SDK · Claude Haiku · OpenAI.</li>
          </ul>
        </Section>

        <Section title="The problem">
          <p>
            Most traders write a plan and then break it: an entry in the middle of a range, a stop moved, a trade
            out of boredom. A journal only helps if someone compares each trade with the plan, and that is tedious.
            A general chatbot does not know the plan, gives generic advice and makes up facts.
          </p>
          <p>
            The goal: review every trade against the trader’s own rules, show where each statement comes from,
            and keep the cost low enough to give the product away for testing.
          </p>
        </Section>

        <Section title="What a review looks like">
          <Image
            src={reviewShot}
            alt="A trade review with two plan violations, quoted plan rules and an expanded knowledge-base source"
            placeholder="blur"
            sizes="(min-width: 768px) 720px, 100vw"
            className="h-auto w-full rounded-2xl border border-border"
          />
          <p className="text-sm text-muted-foreground">
            Risk-reward and stop distance are computed by code and passed to the model as facts. Each violation
            quotes the plan section it breaks; each tip links to the knowledge-base section it came from.
          </p>
        </Section>

        <Section title="Architecture">
          <figure className="flex flex-col gap-3">
            <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
              <Box title="Web" text="Next.js on Vercel" />
              <Arrow />
              <Box title="API" text="Fastify on Railway: auth, budget check, coach chat with tools" />
              <Arrow />
              <Box title="Supabase" text="Postgres + pgvector, Auth, Storage for voice" />
            </div>
            <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
              <span className="hidden md:block" />
              <span className="hidden md:block" />
              <Box title="Queue → Worker" text="BullMQ on Redis: trade reviews, knowledge-base indexing" />
              <span className="hidden md:block" />
              <Box title="AI providers" text="Claude Haiku: chat, reviews, plan checks · OpenAI: transcription, embeddings" />
            </div>
          </figure>
          <p>A trade review in four steps:</p>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            <li><strong>Facts by code.</strong> Risk-reward, stop distance and the trader’s day so far are computed, not asked from the model.</li>
            <li><strong>Knowledge by search.</strong> Search texts are built from the trade, embedded, and matched in pgvector.</li>
            <li><strong>One model call</strong> with a structured output schema validated by Zod.</li>
            <li><strong>Server checks.</strong> Every plan reference and every source id is verified before the review is saved.</li>
          </ol>
        </Section>

        <Section title="Key decisions">
          <div className="flex flex-col gap-5">
            {DECISIONS.map((d) => (
              <article key={d.title} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
                <h3 className="text-lg font-semibold">{d.title}</h3>
                <p>{d.decision}</p>
                <p><span className="font-medium">Why: </span>{d.why}</p>
                <p className="text-muted-foreground"><span className="font-medium text-foreground">Trade-off: </span>{d.tradeOff}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section title="Evaluation">
          <h3 className="font-semibold">Retrieval: does search find the right knowledge-base section?</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-2 pr-4 font-medium">Queries</th>
                  <th className="py-2 pr-4 font-medium">Recall@1</th>
                  <th className="py-2 pr-4 font-medium">Recall@3</th>
                  <th className="py-2 font-medium">MRR@3</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {RETRIEVAL.map((m) => (
                  <tr key={m.label} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4 font-sans">{m.label}</td>
                    <td className="py-2 pr-4">{m.r1}</td>
                    <td className="py-2 pr-4">{m.r3}</td>
                    <td className="py-2">{m.mrr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Method: </span>a hand-labelled golden set of 18 queries:
            15 with an answer (9 Russian, 6 English, one per knowledge-base section) and 3 with no answer;
            text-embedding-3-small over 15 chunks. <span className="font-medium text-foreground">Limits: </span>
            the set is small, so one query moves a metric by about 0.07, and a small knowledge base makes recall@3
            easy. These numbers show the pipeline works, not that it scales.
          </p>
          <h3 className="pt-2 font-semibold">What the eval changed</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              The first run showed query rewriting hurting Russian recall. The cause was a wrong label in the golden
              set, not the system. Now I check the label before fixing the code.
            </li>
            <li>
              Rewriting queries gave no gain on clean queries: the embedding model already matches Russian queries
              to English content. It stays for messy voice input.
            </li>
            <li>
              A similarity threshold could not separate “no answer” queries from real ones, so the model, not a
              number, decides when there is no grounding.
            </li>
          </ul>
          <p>
            There are also eval scripts for reviews and for transcription (10 recorded trades, checking that
            numbers and trading terms survive), and 88 integration tests against a real Postgres in CI, including
            user isolation, idempotent writes and pagination.
          </p>
        </Section>

        <Section title="Cost and safety">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody>
                {COSTS.map((c) => (
                  <tr key={c.item} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">{c.item}</td>
                    <td className="py-2 pr-4 font-mono whitespace-nowrap">{c.value}</td>
                    <td className="py-2 text-muted-foreground">{c.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Sign-up is invite-only: a Supabase “before user created” hook rejects unknown codes, and the API activates the account.</li>
            <li>Voice recordings are deleted right after transcription.</li>
            <li>Demo sandboxes are anonymous users; a scheduled database job deletes them after 24 hours.</li>
            <li>Provider-side spending limits sit behind the per-account budgets.</li>
          </ul>
        </Section>

        <Section title="What went wrong">
          <p>
            After I improved the review prompt, an old review still showed a false violation. Reviews are cached by
            trade, and the cache key did not include the prompt version, so the old answer was never rebuilt. The
            fix is to version the prompt and treat a different version as a cache miss.
          </p>
        </Section>

        <Section title="What’s next">
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {NEXT.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Section>

        <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-6">
          <p className="font-semibold">See it with sample data</p>
          <TryDemoButton />
          <p className="text-sm text-muted-foreground">
            Source code available on request ·{' '}
            <a
              href="https://www.linkedin.com/in/trung-ngo-1bb79a11b"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground hover:underline"
            >
              Trung Ngo on LinkedIn
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}