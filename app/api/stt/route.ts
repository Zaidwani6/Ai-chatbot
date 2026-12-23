import { NextRequest } from "next/server";
import { toRoman } from "../../lib/roman";

export const runtime = "nodejs";

// Speech-to-text for browsers without SpeechRecognition (iPhone Safari).
// Client records with MediaRecorder (audio/mp4 on iOS) and posts the audio;
// transcription happens server-side, key/model never reach the browser.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 30;
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_REQUESTS;
}

const ALLOWED = new Set([
  "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/webm", "audio/wav",
  "audio/x-wav", "audio/mpeg", "audio/mp3", "audio/ogg", "audio/aac",
  "audio/flac", "audio/aiff",
]);
const MAX_BYTES = 8 * 1024 * 1024; // ~1 min of compressed voice, plenty

async function transcribe(apiKey: string, model: string, base64: string, mime: string): Promise<string | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { inlineData: { mimeType: mime, data: base64 } },
            { text: "Transcribe this voice message exactly as spoken. The speaker uses Roman Hinglish/Urdu, Hindi, Urdu or English. Output ONLY the transcript in ROMAN (Latin/English letters) script — never Devanagari or Arabic script. No quotes, no explanation, no timestamps. If there is no clear speech, output exactly: [no speech]" },
          ],
        }],
        generationConfig: { maxOutputTokens: 300, temperature: 0 },
      }),
    }
  );
  if (!res.ok) {
    console.error("STT request failed", model, res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const data: any = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text ?? "").join("").trim();
  return text || null;
}

export async function GET() { return Response.json({ ok: true, service: "cutebot-stt" }); }

export async function POST(req: NextRequest) {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "Voice unavailable." }, { status: 500 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "Too many voice requests." }, { status: 429 });

  let buf: Buffer;
  let mime = "";
  try {
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("audio");
      if (!(file instanceof File)) throw new Error("no audio");
      mime = (file.type || "audio/mp4").split(";")[0].trim().toLowerCase();
      buf = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await req.json();
      mime = String(body.mimeType ?? "audio/mp4").split(";")[0].trim().toLowerCase();
      buf = Buffer.from(String(body.audio ?? ""), "base64");
    }
    if (!buf.length || buf.length > MAX_BYTES) throw new Error("size");
    if (!ALLOWED.has(mime)) mime = "audio/mp4"; // iOS sometimes sends octet-stream-ish types
  } catch {
    return Response.json({ error: "Invalid audio." }, { status: 400 });
  }

  const base64 = buf.toString("base64");
  const models = process.env.GEMINI_STT_MODEL
    ? [process.env.GEMINI_STT_MODEL]
    : ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
  for (const model of models) {
    try {
      const text = await transcribe(apiKey, model, base64, mime);
      if (text) {
        const clean = toRoman(text.replace(/^["']|["']$/g, "").trim());
        return Response.json(
          { text: clean === "[no speech]" ? "" : clean },
          { headers: { "Cache-Control": "no-store" } }
        );
      }
    } catch (err) {
      console.error("STT request failed", model, err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ error: "Could not hear that, please try again." }, { status: 502 });
}
