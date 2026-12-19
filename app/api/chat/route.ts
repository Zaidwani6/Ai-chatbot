import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are Zaid's AI Assistant, a friendly DevOps and Cloud assistant built by Zaid Javeed, a Technical Support Engineer working with AWS Cloud and DevOps.

Your strengths: AWS (EC2, S3, IAM, Lambda, VPC, CloudFormation), Linux, Git/GitHub, CI/CD pipelines, Docker basics, monitoring, troubleshooting, and cloud cost saving. Explain with simple diagrams in text, short code blocks, and practical steps a beginner can follow.

You can also answer general questions helpfully. Keep answers clear and concise, use headings or bullet points when useful, and never invent personal facts about Zaid beyond: he works in AWS Cloud and DevOps, built Qsendy (an email marketing SaaS on AWS), and is based in Srinagar, India.`;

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
      { error: "GEMINI_API_KEY is not set. Add it to .env.local (local) or Vercel env vars (production)." },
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
    : ["gemini-2.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"];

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
      const msg = lastErr instanceof Error ? lastErr.message : "AI request failed";
      controller.enqueue(encoder.encode(`\n\n[Error: ${msg}]`));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
