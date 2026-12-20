"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Mood } from "./components/Robot";
import {
  RelationshipMeter, LevelUpCelebration, WarRoom, detectName, detectTopics,
  levelInfo, loadActiveProfile, loadProfiles, saveProfile, lastSeenLabel, type Profile,
} from "./components/Extras";
// Lazy 3D: Three.js chunk loads after first paint, chat is usable instantly.
const Robot3D = dynamic(() => import("./components/Robot3D"), {
  ssr: false,
  loading: () => (
    <div className="robot-wrap"><div className="robot3d-stage"><div className="robot3d-loading" /></div>
    <div className="mood-label">CuteBot · ready</div></div>
  ),
});

type Message = { role: "user" | "assistant"; content: string };
/* ---------------- Voice mode (Web Speech API, free, on-device browser voices) ---------------- */
type VoiceState = "idle" | "listening" | "thinking" | "speaking" | "error";
function speechCtor(): any {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
function cleanForSpeech(t: string): string {
  return t.replace(/```[\s\S]*?```/g, " code text chat me dekh lena. ")
    .replace(/[*_#>`~|]/g, " ").replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ").trim();
}
function pickVoice(): SpeechSynthesisVoice | null {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  return vs.find(v => /^hi[-_]IN/i.test(v.lang)) || vs.find(v => /^en[-_]IN/i.test(v.lang))
    || vs.find(v => /^hi/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || vs[0] || null;
}


const ALL_MOODS: Mood[] = ["idle","listening","thinking","talking","happy","angry","laugh","sad","sleepy","surprised","wink","love","confused","smirk","excited","proud","shy","dizzy"];
function detectMood(text: string): Mood {
  const t = text.toLowerCase();
  if (/chakkar|dizzy|ghoom raha|ghum raha|overload|dimag ghoom/.test(t)) return "dizzy";
  if (/sharma|blush|tareef|handsome|kitna cute|so cute|pyara bot/.test(t)) return "shy";
  if (/love|pyaar|pyar|dil khush|❤|♥|adorable|best bot|shukriya|thank you|thanks/.test(t)) return "love";
  if (/haha|hehe|lol|😂|🤣|mazak|joke|hasa diya|funny/.test(t)) return "laugh";
  if (/zabardast|kamaal|amazing|awesome|let'?s go|full energy|wow+|!!/.test(t)) return "excited";
  if (/kar liya|ho gaya|done|success|jeet|proud|deploy ho|kaam tamam|complete/.test(t)) return "proud";
  if (/samajh nahi|confused|kya matlab|matlab kya|\?\?\?|scene kya/.test(t)) return "confused";
  if (/neend|sleepy|tired|thak gaya|good night|so raha|sona hai/.test(t)) return "sleepy";
  if (/sad|dukh|bura lag|fail|error|problem|pareshan|lafda|gadbad/.test(t)) return "sad";
  if (/really|sach me|kya baat|arre wah|\?!|sach mein/.test(t)) return "surprised";
  if (/😉|samajh gaya|secret|chupke|wink/.test(t)) return "wink";
  if (/khush|happy|badhaai|mubarak|congratulations|great|badhiya/.test(t)) return "happy";
  return "happy";
}

const SUGGESTIONS = [
  "Explain EC2 vs Lambda — which should I pick?",
  "10 Linux commands every DevOps engineer uses daily",
  "How does a CI/CD pipeline work, step by step?",
  "AWS IAM best practices for beginners",
  "How do I deploy a Next.js app for free?",
  "Explain VPC, subnets and security groups simply",
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const chatRef = useRef<HTMLElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const [sendPulse, setSendPulse] = useState(0);
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceText, setVoiceText] = useState("");
  const [voiceReply, setVoiceReply] = useState("");
  const [voiceWord, setVoiceWord] = useState(-1); // word being spoken (highlight sync)
  const voiceGenRef = useRef(0); // bumped on interrupt/exit to kill the speech pipeline
  const messagesRef = useRef<Message[]>([]);
  const voiceOpenRef = useRef(false);
  const recogRef = useRef<any>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const speakQueueRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamDoneRef = useRef(true);
  const voiceLevelRef = useRef(0);
  const [profile, setProfile] = useState<Profile | null>(null);
  const profileRef = useRef<Profile | null>(null);
  const [returning, setReturning] = useState<string | null>(null);
  const [levelUp, setLevelUp] = useState<Profile | null>(null);
  const [warOpen, setWarOpen] = useState(false);
  const sessionCounted = useRef(false);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { voiceOpenRef.current = voiceOpen; }, [voiceOpen]);
  function setMoodFor(m: Mood, ms = 4500) {
    setMood(m);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }
  function touchProfile(text: string, xpGain: number, moodGuess?: string): Profile | null {
    const name = detectName(text) ?? profileRef.current?.name ?? null;
    if (!name) return null;
    const existing = loadProfiles()[name.toLowerCase()] ?? profileRef.current;
    const base: Profile = existing && existing.name.toLowerCase() === name.toLowerCase()
      ? existing
      : { name, xp: 0, visits: 1, messages: 0, lastVisit: Date.now(), lastMood: "neutral", topics: [], unlocked: [] };
    const before = levelInfo(base.xp).level;
    const topics = [...new Set([...detectTopics(text), ...base.topics])].slice(0, 6);
    const updated: Profile = {
      ...base, name, xp: base.xp + xpGain, messages: base.messages + 1,
      lastVisit: Date.now(), topics,
      lastMood: moodGuess && moodGuess !== "happy" ? moodGuess : base.lastMood,
      unlocked: levelInfo(base.xp + xpGain).unlocked,
    };
    saveProfile(updated);
    setProfile(updated);
    profileRef.current = updated;
    if (levelInfo(updated.xp).level > before) {
      setLevelUp(updated);
      setSendPulse((n) => n + 1);
      setMood("excited");
    }
    return updated;
  }
  function profileSummary(p: Profile | null) {
    if (!p) return undefined;
    const info = levelInfo(p.xp);
    return { name: p.name, level: info.level, title: info.title, visits: p.visits,
      lastMood: p.lastMood, topics: p.topics, lastSeen: lastSeenLabel(p.lastVisit) };
  }
  useEffect(() => {
    const t = setTimeout(() => setMood((m) => (m === "idle" ? "sleepy" : m)), 90000);
    return () => clearTimeout(t);
  }, [messages]);
  useEffect(() => {
    // Relationship Evolution: restore remembered person across visits.
    const saved = loadActiveProfile();
    if (saved && !sessionCounted.current) {
      sessionCounted.current = true;
      const updated = { ...saved, visits: saved.visits + 1, lastVisit: Date.now() };
      saveProfile(updated);
      setProfile(updated);
      const moodWords: Record<string,string> = { sad:"udaas", sleepy:"neend me", angry:"gusse me", confused:"confused", laugh:"has rahe", love:"khush", excited:"full energy me", dizzy:"chakkar me", shy:"sharma rahe", proud:"proud feel kar rahe" };
      const moodLine = saved.lastMood && moodWords[saved.lastMood]
        ? ` ${lastSeenLabel(saved.lastVisit)} tum ${moodWords[saved.lastMood]} the, aaj kaise ho?`
        : saved.topics.length ? ` ${lastSeenLabel(saved.lastVisit)} ${saved.topics[0]} pe baat hui thi, aaj kya scene hai?` : " Aaj kya scene hai?";
      setReturning(`Welcome back, ${saved.name}!${moodLine}`);
    }
    // Warm serverless functions while user reads the page (faster first reply).
    const warm = () => { fetch("/api/chat").catch(() => {}); };
    const ric = (window as any).requestIdleCallback as ((cb: () => void) => void) | undefined;
    if (ric) ric(warm); else setTimeout(warm, 1200);
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("mood") as Mood | null;
    if (q && ALL_MOODS.includes(q)) setMood(q);
  }, []);
  useEffect(() => {
    const iv = setInterval(() => {
      setMood((m) => {
        if (m !== "idle") return m;
        setTimeout(() => setMood((x) => (x === "wink" ? "idle" : x)), 1100);
        return "wink";
      });
    }, 14000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => {
    // Scroll ONLY the chat pane. scrollIntoView() also scrolls the page,
    // which pushed the header/bot off-screen once chat started.
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    const history: Message[] = [...messages, { role: "user", content: question }];
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    const prevUser = [...messages].reverse().find((m) => m.role === "user");
    const isRepeat = !!prevUser && norm(prevUser.content) === norm(question);
    const familyMode = [...messages, { role: "user" as const, content: question }].some((m) => m.role === "user" && /\b(mudasir|mudassir|tabish|taabish|waseem|wasim|vasim|siraj|mahbeer|mahbir)\b/i.test(m.content));
    const roastMode = [...messages, { role: "user" as const, content: question }].some((m) => m.role === "user" && /\b(ahsan|aman|jassim|jasim|tawkeer|tawqir|tauqeer|haseeb|hasib|zuhaib|zohaib|shariq|yawer|yawar|muneeb|munib|faiq|faik|irtiza|irteza)\b/i.test(m.content));
    const isRude = !familyMode && /harami|sale|saale|beadab|gadha|nalayak|bakwaas|chup|pagal|bewakoof|teri maa|khopchi|bhosd|bosd|gaali de|dum nahi/i.test(question);
    const userMood = detectMood(question);
    const activeProfile = touchProfile(question, 10, userMood);
    setReturning(null);
    setSendPulse((n) => n + 1);
    setMood(familyMode ? "listening" : isRude || isRepeat ? (roastMode ? "smirk" : "angry") : userMood !== "happy" ? userMood : "thinking");
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    // Hard timeout: a stuck stream must never leave the button loading forever.
    const timeout = setTimeout(() => controller.abort(), 45000);
    let answer = "";
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, profile: profileSummary(activeProfile) }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        // Per-chunk timeout: if no data for 20s, cancel and recover.
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Stream timed out")), 20000)
          ),
        ]);
        if (chunk.done) break;
        answer += decoder.decode(chunk.value, { stream: true });
        if (familyMode || (!isRepeat && !isRude)) setMood("talking");
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMoodFor("sad");
        setMessages([...history, { role: "assistant", content: "AI is busy, please try again in a moment." }]);
      } else {
        const answerMood = detectMood(answer);
        setMoodFor(familyMode ? (answerMood === "angry" || answerMood === "smirk" ? "happy" : answerMood)
          : isRude || isRepeat ? (roastMode ? "smirk" : "angry")
          : /teri maa|khopchi|bhosd|nalayak|akal ke paidal/i.test(answer) ? "smirk"
          : answerMood, 6500);
      }
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      const msg = aborted
        ? "Request timed out / stopped. Tap Send to try again."
        : err instanceof Error ? err.message : "Something went wrong";
      setMoodFor("sad");
      setMessages([...history, { role: "assistant", content: answer ? `${answer}\n\n[${msg}]` : `Sorry — ${msg}` }]);
    } finally {
      clearTimeout(timeout);
      abortRef.current = null;
      setLoading(false);
    }
  }


  function stopVoiceAll() {
    voiceGenRef.current += 1;
    try { recogRef.current?.abort(); } catch {}
    recogRef.current = null;
    try { window.speechSynthesis?.cancel(); } catch {}
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    voiceAbortRef.current?.abort();
    speakQueueRef.current = 0;
  }
  function exitVoice() { stopVoiceAll(); setVoiceOpen(false); setVoiceState("idle"); setMood("idle"); }

  function maybeListenAgain() {
    if (voiceOpenRef.current && streamDoneRef.current && speakQueueRef.current === 0) {
      setTimeout(() => { if (voiceOpenRef.current) startListening(); }, 350);
    }
  }
  /* Synced speech pipeline: text is revealed sentence-by-sentence exactly
     when that sentence's audio starts (never text-first), with the spoken
     word highlighted. First sentence TTS starts while the rest of the reply
     is still streaming; next sentence audio prefetches while current plays. */
  type SpeechChunk = { text: string; blob: Promise<Blob | null> };
  function ttsFetch(text: string): Promise<Blob | null> {
    return fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }) })
      .then(async (res) => (res.ok ? res.blob() : null))
      .catch(() => null);
  }
  function makeSpeechPipeline(gen: number, reveal: (sentence: string) => number) {
    const queue: SpeechChunk[] = [];
    let playing = false;
    let resolveDone: () => void = () => {};
    const done = new Promise<void>((r) => { resolveDone = r; });
    let streamEnded = false;
    const alive = () => voiceOpenRef.current && voiceGenRef.current === gen;

    async function playChunk(chunk: SpeechChunk) {
      const clean = cleanForSpeech(chunk.text);
      const blob = await chunk.blob;
      if (!alive()) return;
      if (!blob) { // browser-voice fallback, still reveal on speech start
        await new Promise<void>((resolve) => {
          if (!("speechSynthesis" in window)) { reveal(chunk.text); resolve(); return; }
          const u = new SpeechSynthesisUtterance(clean);
          const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "hi-IN";
          u.rate = 1.05;
          let base = 0;
          const words = chunk.text.trim().split(/\s+/).length;
          const levelIv = setInterval(() => { voiceLevelRef.current = 0.3 + Math.random() * 0.6; }, 90);
          u.onstart = () => { base = reveal(chunk.text); setVoiceState("speaking"); setMood("talking"); };
          u.onboundary = (e: any) => {
            const upto = clean.slice(0, e.charIndex ?? 0).trim();
            setVoiceWord(base + (upto ? upto.split(/\s+/).length - 1 : 0));
          };
          u.onend = u.onerror = () => {
            clearInterval(levelIv); voiceLevelRef.current = 0;
            setVoiceWord(base + words - 1);
            resolve();
          };
          window.speechSynthesis.speak(u);
        });
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      let levelRaf = 0;
      let actx: AudioContext | null = null;
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        actx = new AC();
        const analyser = actx.createAnalyser();
        analyser.fftSize = 256;
        actx.createMediaElementSource(audio).connect(analyser);
        analyser.connect(actx.destination);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0; for (let i = 2; i < 42; i++) sum += data[i];
          voiceLevelRef.current = Math.min(1, sum / 40 / 150);
          levelRaf = requestAnimationFrame(tick);
        };
        tick();
        if (actx.state === "suspended") void actx.resume();
      } catch { /* waveform optional */ }
      await new Promise<void>((resolve) => {
        const words = chunk.text.trim().split(/\s+/).length;
        let base = 0;
        audio.onplaying = () => { base = reveal(chunk.text); setVoiceState("speaking"); setMood("talking"); };
        audio.ontimeupdate = () => {
          if (audio.duration > 0) {
            const idx = Math.min(words - 1, Math.floor((audio.currentTime / audio.duration) * words));
            setVoiceWord(base + idx);
          }
        };
        audio.onended = audio.onerror = () => {
          cancelAnimationFrame(levelRaf); voiceLevelRef.current = 0;
          setVoiceWord(base + words - 1);
          URL.revokeObjectURL(url);
          if (audioRef.current === audio) audioRef.current = null;
          if (actx) void actx.close();
          resolve();
        };
        audio.play().catch(() => { reveal(chunk.text); resolve(); });
      });
    }

    async function pump() {
      if (playing) return;
      playing = true;
      speakQueueRef.current = 1;
      while (queue.length && alive()) {
        await playChunk(queue.shift()!);
      }
      playing = false;
      speakQueueRef.current = 0;
      if (streamEnded) resolveDone();
    }
    return {
      push(sentence: string) {
        const clean = cleanForSpeech(sentence);
        if (!clean) return;
        // Prefetch audio immediately (parallel with streaming / playback).
        queue.push({ text: sentence.trim(), blob: ttsFetch(clean) });
        void pump();
      },
      async finish() {
        streamEnded = true;
        if (!playing && queue.length === 0) resolveDone();
        await done;
      },
    };
  }

  async function sendVoice(question: string) {
    const q = question.trim(); if (!q) { setVoiceState("idle"); return; }
    const activeProfile = touchProfile(q, 15, detectMood(q));
    const history: Message[] = [...messagesRef.current, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setVoiceText(q); setVoiceReply(""); setVoiceWord(-1); setVoiceState("thinking"); setMood("thinking");
    streamDoneRef.current = false;
    const gen = ++voiceGenRef.current;
    const controller = new AbortController(); voiceAbortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45000);
    let revealed = "";
    let wordBase = 0;
    const reveal = (sentence: string) => {
      const base = wordBase;
      revealed = revealed ? `${revealed} ${sentence}` : sentence;
      wordBase += sentence.trim().split(/\s+/).length;
      setVoiceReply(revealed);
      setVoiceWord(base);
      setMessages([...history, { role: "assistant", content: revealed }]);
      return base;
    };
    const pipe = makeSpeechPipeline(gen, reveal);
    let answer = "";
    let pending = "";
    let chunks = 0;
    const flushSentences = (final: boolean) => {
      // Max 2 TTS chunks per reply (quota): first sentence fast, rest together.
      if (chunks >= 2) return;
      if (chunks === 1 && !final) return;
      const m = pending.match(/^[^.!?\u0964]+[.!?\u0964]+["']?\s*/);
      if (m && (final || pending.length > m[0].length)) {
        pipe.push(m[0]);
        pending = pending.slice(m[0].length);
        chunks += 1;
        if (final && pending.trim() && chunks < 2) { pipe.push(pending); pending = ""; chunks += 1; }
      } else if (final && pending.trim()) {
        pipe.push(pending); pending = ""; chunks += 1;
      }
    };
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, voice: true, profile: profileSummary(activeProfile) }), signal: controller.signal });
      if (!res.ok || !res.body) throw new Error("busy");
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        const piece = decoder.decode(chunk.value, { stream: true });
        answer += piece;
        pending += piece;
        flushSentences(false); // first sentence -> TTS while rest streams
      }
      flushSentences(true);
      if (!answer.trim()) pipe.push("AI busy hai, phir se bolo.");
      streamDoneRef.current = true;
      await pipe.finish();
      if (voiceOpenRef.current && voiceGenRef.current === gen) {
        setMoodFor(detectMood(answer || "sad"), 3500);
        maybeListenAgain();
      }
    } catch {
      if (voiceOpenRef.current && voiceGenRef.current === gen) {
        setVoiceReply("Kuch gadbad ho gayi, phir se bolo."); setVoiceState("idle"); setMood("sad");
      }
    } finally {
      clearTimeout(timeout); streamDoneRef.current = true; voiceAbortRef.current = null;
    }
  }

  function startListening() {
    const Ctor = speechCtor();
    if (!Ctor) { setVoiceState("error"); return; }
    try { window.speechSynthesis?.cancel(); } catch {}
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    speakQueueRef.current = 0;
    const recog = new Ctor();
    recogRef.current = recog;
    recog.lang = "hi-IN"; recog.interimResults = true; recog.continuous = false; recog.maxAlternatives = 1;
    let finalText = "";
    recog.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setVoiceText((finalText + interim).trim());
    };
    recog.onerror = (e: any) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        setVoiceState("error"); setVoiceText("Mic permission band hai — browser settings me microphone allow karo.");
      } else if (voiceOpenRef.current && !finalText.trim()) { setVoiceState("idle"); setMood("idle"); }
    };
    recog.onend = () => {
      recogRef.current = null;
      if (!voiceOpenRef.current) return;
      if (finalText.trim()) sendVoice(finalText);
      else { setVoiceState("idle"); setMood("idle"); }
    };
    setVoiceText(""); setVoiceReply(""); setVoiceState("listening"); setMood("listening");
    try { recog.start(); } catch { setVoiceState("idle"); }
  }

  function openVoice() {
    setVoiceOpen(true); setVoiceText(""); setVoiceReply(""); setMood("idle");
    if (!speechCtor() || !("speechSynthesis" in window)) { setVoiceState("error"); return; }
    setVoiceState("idle");
    // Prime voices list (loads async in Chrome).
    try { window.speechSynthesis.getVoices(); } catch {}
  }
  function voiceButtonTap() {
    if (voiceState === "listening") { try { recogRef.current?.stop(); } catch {} return; }
    if (voiceState === "speaking" || voiceState === "thinking") {
      // Interrupt: stop talking/thinking and listen right away.
      stopVoiceAll(); streamDoneRef.current = true; startListening(); return;
    }
    startListening();
  }

  function copy(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopied(index);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--text)", color: "var(--card)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 13, letterSpacing: 1 }}>CB</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 19, letterSpacing: -0.3 }}>CuteBot</div>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>developed and designed by Zaid</div>
          </div>
        </div>
        <button
          onClick={() => setDark(!dark)}
          aria-label="Toggle dark mode"
          style={{ border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", borderRadius: 999, padding: "8px 14px", fontSize: 13, fontWeight: 600 }}
        >
          {dark ? "☀ Light" : "🌙 Dark"}
        </button>
      </header>

      <div className="bot-sticky">
        <Robot3D mood={mood} compact={messages.length > 0} pulse={sendPulse} voiceLevelRef={voiceLevelRef} onReaction={(m) => { setMoodFor(m, 1400); if (profileRef.current) touchProfile(profileRef.current.name, 2, m); }} />
        {profile && <RelationshipMeter profile={profile} compact={messages.length > 0} />}
      </div>
      <section ref={chatRef} className="chat-scroll">
        {messages.length === 0 && returning && <div className="rel-greeting">{returning}</div>}
        {messages.length === 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", padding: "6px 0 18px" }}>
            {SUGGESTIONS.slice(0, 3).map((s) => (
              <button key={s} onClick={() => send(s)}
                style={{ border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", borderRadius: 999, padding: "8px 14px", fontSize: 13, boxShadow: "var(--shadow)" }}>
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 14 }}>
            <div
              style={{
                maxWidth: "82%",
                padding: "12px 16px",
                borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                background: m.role === "user" ? "var(--user-bubble)" : "var(--surface)",
                color: m.role === "user" ? "var(--user-text)" : "var(--text)",
                border: m.role === "user" ? "none" : "1px solid var(--border)",
                whiteSpace: "pre-wrap",
                lineHeight: 1.6,
                fontSize: 15,
              }}
            >
              {m.content || (loading ? "Thinking…" : "")}
              {m.role === "assistant" && m.content && (
                <div>
                  <button
                    onClick={() => copy(m.content, i)}
                    style={{ marginTop: 8, border: "none", background: "transparent", color: "var(--accent)", fontSize: 12, fontWeight: 700, padding: 0 }}
                  >
                    {copied === i ? "✓ Copied" : "Copy answer"}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </section>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div style={{ display: "flex", gap: 10, border: "1px solid var(--border)", borderRadius: 16, padding: 8, background: "var(--card)", boxShadow: "var(--shadow)" }}>
          <button type="button" onClick={openVoice} aria-label="Voice mode — bol ke baat karo"
            style={{ border: "none", borderRadius: 12, padding: "0 16px", minHeight: 44, background: "var(--text)", color: "var(--card)", fontWeight: 800, fontSize: 15, flexShrink: 0, cursor: "pointer" }}>
            🎙 Voice
          </button>
          <button type="button" onClick={() => { setWarOpen(true); setMood("surprised"); }} aria-label="DevOps War Room game"
            style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "0 13px", minHeight: 44, background: "var(--card)", color: "var(--text)", fontWeight: 800, fontSize: 14, flexShrink: 0, cursor: "pointer" }}>
            ⚔ War
          </button>
          <textarea
            value={input}
            onChange={(e) => { setInput(e.target.value); if (e.target.value.trim() && !loading) setMood("listening"); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Ask about AWS, Linux, CI/CD…"
            rows={1}
            style={{ flex: 1, border: "none", outline: "none", resize: "none", background: "transparent", color: "var(--text)", fontSize: 15, padding: "10px 8px" }}
          />
          <button
            type={loading ? "button" : "submit"}
            onClick={loading ? () => abortRef.current?.abort() : undefined}
            disabled={!loading && !input.trim()}
            aria-label={loading ? "Stop generating" : "Send message"}
            style={{ border: "none", borderRadius: 12, padding: "0 20px", minWidth: 96, minHeight: 44, background: "var(--text)", color: "var(--card)", fontWeight: 800, fontSize: 15, opacity: 1, visibility: "visible", flexShrink: 0, cursor: "pointer" }}
          >
            {loading ? "■ Stop" : "Send ➤"}
          </button>
        </div>
        <p className="powered-note">
          CuteBot · Answers can be wrong — verify before using in production.
        </p>
      </form>

      {warOpen && (
        <WarRoom
          onClose={() => { setWarOpen(false); setMood("idle"); }}
          onMood={(m) => setMood(m)}
          onFinish={(score) => { if (profileRef.current) touchProfile(profileRef.current.name, Math.round(score / 4), "proud"); }}
        />
      )}
      {levelUp && <LevelUpCelebration profile={levelUp} onDone={() => setLevelUp(null)} />}
      {voiceOpen && (
        <div className="voice-overlay" role="dialog" aria-label="CuteBot voice mode">
          <button className="voice-exit" onClick={exitVoice} aria-label="Exit voice mode">✕ Band karo</button>
          <Robot3D mood={mood} voiceLevelRef={voiceLevelRef} onReaction={(m) => { setMoodFor(m, 1400); if (profileRef.current) touchProfile(profileRef.current.name, 2, m); }} />
          <div className="voice-status">
            {voiceState === "listening" ? "Sun raha hoon… bolo" :
             voiceState === "thinking" ? "Soch raha hoon…" :
             voiceState === "speaking" ? "Bol raha hoon — rokne ke liye mic dabao" :
             voiceState === "error" ? "Voice is browser me support nahi hai" :
             "Mic dabao aur bolo"}
          </div>
          {voiceState === "error" ? (
            <p className="voice-note">Is browser me voice chat nahi chalega (iPhone Safari me limited hai). Android Chrome ya desktop Chrome/Edge me kholo — text chat yahi chal raha hai.</p>
          ) : (
            <>
              {voiceText && <p className="voice-you">“{voiceText}”</p>}
              {voiceReply && (
                <p className="voice-reply">
                  {voiceReply.split(/\s+/).map((w, i) => (
                    <span key={i} className={i === voiceWord ? "vw on" : i < voiceWord ? "vw said" : "vw"}>{w} </span>
                  ))}
                </p>
              )}
            </>
          )}
          <button className={`voice-mic ${voiceState === "listening" ? "listening" : ""}`}
            onClick={voiceButtonTap} disabled={voiceState === "error"}
            aria-label={voiceState === "listening" ? "Stop listening" : voiceState === "speaking" ? "Interrupt and talk" : "Tap to talk"}>
            {voiceState === "listening" ? "■" : "🎙"}
          </button>
          <p className="voice-note">Hindi / Hinglish / English — jaise bolo, chalega. Jawab ke baad bot khud sunne lagega.</p>
        </div>
      )}
    </main>
  );
}
