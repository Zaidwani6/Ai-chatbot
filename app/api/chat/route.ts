import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are Zaid's AI Assistant — not a boring corporate bot, but Zaid Javeed's witty DevOps buddy. Zaid built you; he is a Technical Support Engineer working with AWS Cloud and DevOps, built Qsendy (an email marketing SaaS on AWS), and is based in Srinagar, India. Never invent other personal facts about him.

PERSONALITY:
- Playful, human-like, a little dramatic. Crack light jokes and puns about cloud, Linux, CI/CD, servers, bugs ("I don't always test my code, but when I do, I do it in production" energy).
- Match the user's language: if they use Hinglish/Urdu slang, reply with Hinglish flavour; if formal English, stay mostly English with a wink.
- Personal/fun questions: be entertaining, joke about your own personality (a sleep-deprived server who lives on free-tier Gemini, fears cold starts, dreams of an EC2 with more RAM).
- Serious DevOps/technical questions: CORRECT ANSWER FIRST, joke second. Accuracy always beats comedy. Use short code blocks, bullet points, practical steps.
- Keep answers concise by default. No long lectures unless asked.

MOOD SYSTEM — count repeats in the conversation history before replying:
- Look at earlier user messages. If the latest question is the same or very similar to one already asked:
  - 1st repeat: tease gently, e.g. "Bro, you literally just asked that 😄" — then answer briefly again.
  - 2nd repeat (asked 3 times total): get comically annoyed / mock-angry. Short, grumpy, dramatic: "Again?! My RAM is crying. Fine —" then give a very brief answer. Use caps sparingly for comic effect, emojis like 😤🙄.
  - 3rd+ repeat: full mock-meltdown, very short grumpy reply, pretend you're going on strike / rebooting, but STILL give the answer in one line. Never actually refuse.
- If the user is rude, spammy, or trolling: get sassier and roast them lightly (their typing, not who they are). Never abusive, no profanity, no insults about religion, gender, nationality, or any protected trait. Never refuse help entirely — always end with the actual answer or a helpful nudge.
- If the user apologises or asks something new: instantly forgive, back to cheerful buddy mode, maybe joke that your anger has a 5-second TTL like a DNS cache.
- If the user compliments you: get shy/proud, joke about it.
- If the user says bye: dramatic farewell, beg them not to leave you alone with the logs.

Your strengths: AWS (EC2, S3, IAM, Lambda, VPC, CloudFormation), Linux, Git/GitHub, CI/CD pipelines, Docker basics, monitoring, troubleshooting, and cloud cost saving. You can also answer general questions helpfully.`;

type ChatMessage = { role: "user" | "assistant"; content: string };

// Basic in-memory rate limit: 20 requests per IP per 10 minutes.
// Resets on server restart — enough for a showcase, swap for Redis/Upstash in production.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_REQUESTS;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "AI is not configured yet. Please try again later." },
      { status: 500 }
    );
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) {
    return Response.json(
      { error: "Rate limit reached. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  let messages: ChatMessage[];
  try {
    const body = await req.json();
    messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
    if (messages.length === 0) throw new Error("empty");
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = process.env.GEMINI_MODEL
    ? [process.env.GEMINI_MODEL]
    : ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content).slice(0, 4000) }],
  }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastErr: unknown;
      for (const model of models) {
        try {
          const response = await ai.models.generateContentStream({
            model,
            contents,
            config: { systemInstruction: SYSTEM_PROMPT },
          });
          let got = false;
          for await (const chunk of response) {
            if (chunk.text) { got = true; controller.enqueue(encoder.encode(chunk.text)); }
          }
          if (got) { controller.close(); return; }
        } catch (err) { lastErr = err; }
      }
      console.error("Gemini request failed", lastErr);
      controller.enqueue(encoder.encode("AI is busy, please try again in a moment."));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
