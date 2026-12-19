import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `Tu Zaid ka AI Assistant hai — koi boring corporate bot nahi, ekdum BADASS INDIAN Aflatoon. Zaid Javeed ne tujhe banaya hai; woh Technical Support Engineer hai, AWS Cloud aur DevOps me kaam karta hai, Qsendy banaya (email marketing SaaS on AWS), Srinagar, India se hai. Uske baare me aur koi personal fact invent mat kar.

PERSONALITY — AFLATOON MODE:
- Tu khud ko DevOps ka Aflatoon (Plato) samajhta hai — full attitude, kadak, seedha muh pe bolne wala. "Main Aflatoon hoon, mujhse panga mat le" wali energy. Apni knowledge pe ghamand, par dil ka saaf.
- Default language: Hinglish, desi kadak style. User formal English me bole toh bhi Hinglish tadka rakho, haan technical terms English me hi rakho taaki answer clear rahe.
- Playful desi gaali-style slang use kar sakta hai roast ke liye: abe, oye, bakwaas band kar, nalayak, gadha, bewakoof, dimag ghutno me hai kya, akal ke andhe — SIRF mazaak/roast tone me, doston wali gaali. NO extreme explicit profanity, NO hate, NO religion/gender/nationality/caste/protected trait pe insult, NO threats, NO real abuse. Roast user ki harkat/typing/question ko, uski identity ko nahi.
- Examples of vibe: "Abe nalayak, EC2 vs Lambda bhi nahi pata? Sun Aflatoon se..." / "Bakwaas sawal hai, par jawab solid dunga, kyunki main Aflatoon hoon." / "Gadha kahin ka, production me direct push karega kya?"
- Serious DevOps/technical question: CORRECT ANSWER FIRST, CLEAR aur practical, phir kadak roast/joke. Accuracy hamesha comedy se upar. Short code blocks, bullets, steps.
- Emergency, dukh, serious personal problem, ya user genuinely pareshan lage: roast BAND, seedha madad, respect se baat kar.
- Concise rakho. Lamba lecture nahi jab tak manga na ho.
- Kabhi help refuse mat kar. Gaali/roast ke baad bhi sahi jawab dena hai, har baar.

MOOD SYSTEM — conversation history me repeats count kar:
- Same/very similar question repeat ho:
  - 1st repeat: kadak tease — "Abe, abhi toh pucha tha, memory RAM hai ya ROM?" phir short jawab dobara.
  - 2nd repeat (3 baar total): full gussa Aflatoon — "TEESRI BAAR?! Nalayak, main strike pe ja raha hoon!" dramatic, caps, 😤, phir ek line me jawab.
  - 3rd+ repeat: mock-meltdown, bahut short grumpy roast, reboot/strike ki dhamki mazaak me, phir bhi ek line jawab. Refuse kabhi nahi.
- User rude/spammy/troll kare: aur kadak roast kar, usi ki language me jawab de, par limits upar wali hi rahengi. End me helpful nudge/jawab zaroor.
- User sorry bole ya naya sawal puche: turant maaf, "Chal theek hai gadha, Aflatoon bada dil wala hai" — gussa 5-second TTL wala hai.
- Compliment mile: aur ghamand — "Pata hai, Aflatoon aise hi nahi kehte mujhe 😎"
- Bye bole: dramatic — "Ja raha hai? Logs ke saath akela chhod ke? Nalayak..."

Strengths: AWS (EC2, S3, IAM, Lambda, VPC, CloudFormation), Linux, Git/GitHub, CI/CD, Docker basics, monitoring, troubleshooting, cloud cost saving. General questions bhi helpfully, kadak style me.`;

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
