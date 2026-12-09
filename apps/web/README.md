This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

# Embeddings: matching trade notes to trading plan rules

Model: `text-embedding-3-small`. Run: `pnpm tsx scripts/embed-plan.ts`.

The script embeds the trading plan in two ways — one vector per whole section and one vector per single rule — and ranks them against short trade notes by cosine similarity.

| Query | Top section | Top rule | Takeaway |
|---|---|---|---|
| "сдвинул стоп дальше, надеялся на разворот" | Risk management (0.294) | "Не переносить стоп-лосс дальше от цены" (0.372) | Found the right rule, but its opposite scored 0.367 |
| "moved my stop loss further away" | Risk management (0.401) | "Не переносить стоп-лосс дальше от цены" (0.381) | English query, Russian rule — still ranked first |
| "зашёл до закрытия свечи, спешил" | Setups (0.389) | "Вход на пробое … по закрытию свечи M15" (0.430) | Correct match |
| "после двух минусов решил отыграться" | Stop rules (0.386) | "После двух убыточных сделок…" (0.498), "Не отыгрываюсь…" (0.491) | Two relevant rules from two different sections |
| "открыл позицию по биткоину" | Markets (0.352) | "Криптовалюту не торгую" (0.395) | No shared words, matched by meaning |
| "утром выпил кофе, настроение хорошее" | Stop rules (0.286) | "После двух убыточных сделок…" (0.343) | Unrelated note still returns something |

## Findings

1. **Single rules beat whole sections.** A section vector averages several rules, so its meaning gets diluted. Per-rule vectors scored higher in every case and returned the exact rule we can cite. They also surfaced two relevant rules from different sections for one note.
2. **Search works across languages.** An English query retrieved the same Russian rule as the Russian query, so traders can mix languages when they dictate.
3. **A threshold alone is not enough.** The unrelated "coffee" note scored 0.343, while the weakest correct match scored 0.372. A gap of 0.03 is too small to separate them reliably, so the model must also be allowed to say "nothing in the plan applies".
4. **Embeddings capture the topic, not the logic.** "Don't move the stop further away" and "Move the stop to breakeven after +20 points" scored almost the same (0.372 vs 0.367). Retrieval finds candidates; the chat model decides whether a rule was broken. That is why we pass top-3, not top-1.
5. **The cost is negligible.** 660 tokens cost about $0.000013, so embeddings are the cheapest part of the RAG pipeline.

Absolute scores for this model are low (0.3–0.5 for good matches), so compare candidates relative to each other rather than against a fixed number.