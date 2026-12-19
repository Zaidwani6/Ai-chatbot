# CuteBot — developed and designed by Zaid

A simple AI chat assistant showcase: ask questions about **DevOps, AWS Cloud, Linux and CI/CD** (or anything general) and get streaming answers. Built by **Zaid Javeed** as a portfolio project showing LLM API integration, streaming, secret management, rate limiting, and CI/CD deployment.

**Live demo:** https://ai-chatbot-haseeb-portfolio.vercel.app

## Personality

Not a boring corporate bot — a witty DevOps buddy with moods:

- Cracks jokes/puns about cloud, Linux and CI/CD; matches your language (Hinglish if you use it).
- Serious question? Correct answer first, joke second.
- Ask the same question again and it teases you; ask a third time and it gets comically grumpy (but still answers).
- Rude or spammy? It gets sassy — never abusive, never refuses help.
- Apologise or change topic and it instantly forgives, like a DNS cache with a 5-second TTL.

## Architecture

```
Visitor ──▶ Next.js chat UI (app/page.tsx)
              │  POST /api/chat  { messages: [...] }
              ▼
            API route (app/api/chat/route.ts)  ── server only
              │  • reads GEMINI_API_KEY from env (never in browser / git)
              │  • basic in-memory rate limit (20 req / IP / 10 min)
              │  • DevOps/Cloud system prompt
              ▼
            Google Gemini API (free tier) ── streaming reply ──▶ UI renders word-by-word
```

- **Frontend:** Next.js App Router + TypeScript, premium white/black/orange design, suggested DevOps prompts, copy-answer button, dark/light toggle.
- **Backend:** One API route, no database, no auth — deliberately simple showcase scope.
- **AI:** Google Gemini (`gemini-3.5-flash-lite (fallback gemini-3.8-flash)` by default) via `@google/genai`, streamed with `generateContentStream`.
- **Secrets:** API key only in environment variables (`.env.local` locally, Vercel env vars in production). `.env*` is gitignored except `.env.example`.

## Run locally

```bash
npm install
cp .env.example .env.local   # then paste your Gemini key into .env.local
npm run dev                  # http://localhost:3000
```

Get a free Gemini key: https://aistudio.google.com/apikey (sign in with Google → Create API key).

## Deploy free on Vercel

1. Push this repo to GitHub.
2. Go to https://vercel.com → **Add New → Project** → import the GitHub repo. Framework preset: Next.js (auto-detected).
3. In **Environment Variables**, add `GEMINI_API_KEY` = your key (Production + Preview).
4. Click **Deploy**. You get a free `https://<project>.vercel.app` domain.
5. Every `git push` to `main` auto-deploys a new version (CI/CD). Pull requests get preview URLs.

Optional custom domain: Vercel → Project → Settings → Domains → add e.g. `ai.yourdomain.tech` and create the DNS record Vercel shows.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Free key from Google AI Studio. Server-side only. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite (fallback gemini-3.8-flash)`. |

## Notes / limits

- Rate limit is in-memory per server instance — fine for a showcase; use Upstash Redis for production.
- Gemini free tier has daily/request quotas; heavy traffic may hit them. The UI surfaces API errors instead of failing silently.
- No chat history is stored anywhere; history lives only in the browser tab.
