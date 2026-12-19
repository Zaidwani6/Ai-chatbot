import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

// Natural voice replies, server-side only. Key/model never reach the browser.
// Free-tier speech quota is small (roughly 10-15 requests/day/model), so the
// client makes exactly ONE call per reply; on failure it falls back to the
// browser's built-in voice.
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
function pcmToWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8); header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "Voice unavailable." }, { status: 500 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "Too many voice requests." }, { status: 429 });

  let text = "";
  try {
    const body = await req.json();
    text = String(body.text ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
    if (!text) throw new Error("empty");
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = process.env.GEMINI_TTS_MODEL
    ? [process.env.GEMINI_TTS_MODEL]
    : ["gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];
  const prompt = `Say this in a warm, playful, natural conversational Hinglish tone at a brisk, lively pace with no long pauses, like a funny desi friend talking on a call. Speak only the transcript, nothing else:\n\n${text}`;

  for (const model of models) {
    try {
      const response: any = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
        },
      });
      const part = response?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data);
      if (!part) continue;
      const pcm = Buffer.from(part.inlineData.data, "base64");
      if (pcm.length < 1000) continue;
      return new Response(new Uint8Array(pcmToWav(pcm)), {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
      });
    } catch (err) {
      console.error("TTS request failed", err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ error: "Voice unavailable right now." }, { status: 502 });
}
