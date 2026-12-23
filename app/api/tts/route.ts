import { NextRequest } from "next/server";

export const runtime = "nodejs";

// Natural voice replies, server-side only. Key/model never reach the browser.
// IMPORTANT: Gemini 3.8 TTS reads `text` as a VERBATIM transcript — style
// directions written into the text get spoken aloud (that was the bug where
// the bot spoke English instruction lines before the answer). Style goes in
// `speechMetadata.style`, text holds only the words to speak.
// Free-tier speech quota is small, so the client makes ONE call per reply;
// on failure it falls back to the browser's built-in voice.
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

// Raw PCM (24kHz, 16-bit, mono) -> WAV container the browser can play.
// If the API already returns a WAV file, pass it through untouched.
function toWav(buf: Buffer, sampleRate = 24000): Buffer {
  if (buf.length > 44 && buf.toString("ascii", 0, 4) === "RIFF") return buf;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + buf.length, 4);
  header.write("WAVE", 8); header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits
  header.write("data", 36); header.writeUInt32LE(buf.length, 40);
  return Buffer.concat([header, buf]);
}

async function synth(apiKey: string, model: string, text: string, withStyle: boolean): Promise<Buffer | null> {
  const part: Record<string, unknown> = { text };
  if (withStyle) {
    part.speechMetadata = { style: "warm, playful, natural Hinglish conversation, brisk lively pace, no long pauses" };
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [part] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
        },
      }),
    }
  );
  if (!res.ok) {
    console.error("TTS request failed", model, res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const data: any = await res.json();
  const audio = data?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data);
  if (!audio) return null;
  const buf = Buffer.from(audio.inlineData.data, "base64");
  return buf.length >= 1000 ? buf : null;
}

export async function GET() { return Response.json({ ok: true, service: "cutebot-voice" }); }

export async function POST(req: NextRequest) {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "Voice unavailable." }, { status: 500 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "Too many voice requests." }, { status: 429 });

  let text = "";
  try {
    const body = await req.json();
    // Short text = faster generation and shorter speech. Voice replies are
    // already capped server-side; this is a safety net.
    text = String(body.text ?? "").replace(/\s+/g, " ").trim().slice(0, 220);
    if (!text) throw new Error("empty");
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Lite model first for speed (built for voice agents), flagship next,
  // older preview last. Style metadata only on 3.8 models; if a model
  // rejects it, retry that model with verbatim text alone.
  const models = process.env.GEMINI_TTS_MODEL
    ? [process.env.GEMINI_TTS_MODEL]
    : ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];

  for (const model of models) {
    try {
      let buf = await synth(apiKey, model, text, model.includes("3.8"));
      if (!buf && model.includes("3.8")) buf = await synth(apiKey, model, text, false);
      if (buf) {
        return new Response(new Uint8Array(toWav(buf)), {
          headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
        });
      }
    } catch (err) {
      console.error("TTS request failed", model, err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ error: "Voice unavailable right now." }, { status: 502 });
}
