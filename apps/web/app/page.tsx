import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { Clock, Coins, MicOff, ShieldCheck, TrendingUp } from 'lucide-react';
import { TryDemoButton } from '@/components/TryDemoButton';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import diaryShot from '@/public/landing/diary.png';
import reviewShot from '@/public/landing/review.png';
import coachShot from '@/public/landing/coach-entry.png';
import phoneShot from '@/public/landing/phone.png';

type Feature = {
  title: string;
  text: string;
  image: StaticImageData;
  alt: string;
  narrow?: boolean;
};

const FEATURES: Feature[] = [
  {
    title: 'Log a trade by talking',
    text: 'Say it or type it. The coach turns your words into a trade card with entry, stop and take-profit, and asks when something does not fit your plan. Nothing is saved until you press Accept.',
    image: coachShot,
    alt: 'The coach notices BTC is not in the plan, then shows a trade card with Edit and Accept buttons',
  },
  {
    title: 'Every trade reviewed against your plan',
    text: 'Ask for a review of any trade and it runs in the background. It quotes the exact rule from your plan, computes risk-reward in code, and links every tip to the knowledge-base section it came from.',
    image: reviewShot,
    alt: 'A trade review listing two plan violations with quoted rules and an expanded source',
  },
  {
    title: 'Ask about your week, from your phone',
    text: 'Ask "How was my week?" and the coach reads win rate, results and emotions from your journal with a database query instead of guessing. On a phone the coach opens full screen.',
    image: phoneShot,
    alt: 'The diary on a phone with daily stats, a reviewed trade and the Ask the coach button',
    narrow: true,
  },
];

const STEPS = [
  { title: 'Write your plan', text: 'Instruments, setups, risk rules and your emotional limits. The coach checks your plan too.' },
  { title: 'Log trades', text: 'By voice or text in the coach, or with a form. You confirm every entry.' },
  { title: 'Get reviews and ask', text: 'Each trade is reviewed against your plan. Ask the coach about any day or week.' },
];

const TRUST = [
  { icon: Coins, title: 'Costs are capped', text: 'Every account has an AI budget, checked before each model call.' },
  { icon: MicOff, title: 'Voice is not stored', text: 'Recordings are deleted right after transcription.' },
  { icon: Clock, title: 'Demo cleans up', text: 'Demo sandboxes and their data are deleted after 24 hours.' },
  { icon: ShieldCheck, title: 'You stay in control', text: 'The coach never writes to your journal or plan without your Accept.' },
];

const outlineCta = cn(buttonVariants({ variant: 'outline' }), 'h-11 rounded-xl px-5 text-[15px]');

function Screenshot({ image, alt, preload = false, className }: { image: StaticImageData; alt: string; preload?: boolean; className?: string }) {
  return (
    <Image
      src={image}
      alt={alt}
      preload={preload}
      placeholder="blur"
      sizes="(min-width: 1152px) 1100px, 100vw"
      className={cn('h-auto w-full rounded-2xl border border-border shadow-[0_24px_60px_-24px_rgba(21,23,28,0.28)]', className)}
    />
  );
}

export default function Landing() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2.5 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <TrendingUp className="size-5" />
          </span>
          Trading Journal
        </Link>
        <nav className="flex items-center gap-1">
          <Link href="/case-study" className={cn(buttonVariants({ variant: 'ghost' }), 'h-9 px-3')}>
            Case study
          </Link>
          <Link href="/login" className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        {/* Hero: what it is and one action, readable in five seconds. */}
        <section className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 pt-10 pb-16 text-center md:pt-16">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            An AI coach that checks every trade against your own plan
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
            Log trades by voice, then get a review that quotes the rule you broke and shows where the advice comes from.
          </p>
          <div className="flex flex-wrap items-start justify-center gap-3">
            <TryDemoButton />
            <Link href="/case-study" className={outlineCta}>
              Read the case study
            </Link>
          </div>
          <p className="text-sm text-muted-foreground">No sign-up. A sandbox with a sample plan and trades, deleted after 24 hours.</p>
          <Screenshot
            image={diaryShot}
            alt="The diary with daily stats and review badges, and the coach answering How was my week?"
            preload
            className="mt-6"
          />
        </section>

        <section className="mx-auto flex max-w-6xl flex-col gap-20 px-5 py-16">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="grid items-center gap-8 md:grid-cols-[2fr_3fr] md:gap-12">
              <div className={cn('flex flex-col gap-3', i % 2 === 1 && 'md:order-2')}>
                <h2 className="text-2xl font-semibold tracking-tight">{f.title}</h2>
                <p className="text-pretty text-muted-foreground">{f.text}</p>
              </div>
              <Screenshot image={f.image} alt={f.alt} className={cn(f.narrow && 'mx-auto max-w-[300px]')} />
            </div>
          ))}
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-accent font-mono text-sm text-accent-foreground">
                    {i + 1}
                  </span>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">Safe to try</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t) => (
              <li key={t.title} className="flex flex-col gap-2">
                <t.icon className="size-5 text-primary" />
                <h3 className="font-semibold">{t.title}</h3>
                <p className="text-sm text-muted-foreground">{t.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* The CTA again: a visitor who scrolled this far should not scroll back up. */}
        <section className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 pt-8 pb-20 text-center">
          <h2 className="text-3xl font-semibold tracking-tight">See it with sample data</h2>
          <div className="flex flex-wrap items-start justify-center gap-3">
            <TryDemoButton />
            <Link href="/case-study" className={outlineCta}>
              How it is built
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted-foreground">
          <span>
            Built by{' '}
            <a
              href="https://www.linkedin.com/in/trung-ngo-1bb79a11b"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground hover:underline"
            >
              Trung Ngo
            </a>
          </span>
          <span>Source code available on request</span>
        </div>
      </footer>
    </div>
  );
}