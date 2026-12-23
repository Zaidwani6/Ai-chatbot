"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
type Mood = string;
import { toRoman } from "./lib/roman";
// War Room game loads only when opened (keeps initial bundle light).
const WarRoom = dynamic(() => import("./components/Extras").then(m => m.WarRoom), { ssr: false });

type Message = { role: "user" | "assistant"; content: string };
/* ---------------- Voice mode (Web Speech API, free, on-device browser voices) ---------------- */
type VoiceState = "idle" | "listening" | "thinking" | "speaking" | "error";
function speechCtor(): any {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
/* iPhone Safari has no SpeechRecognition: record with MediaRecorder
   (audio/mp4 on iOS) and transcribe server-side via /api/stt. */
function recorderMime(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return null;
  if (!navigator.mediaDevices?.getUserMedia) return null;
  const candidates = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", ""];
  for (const c of candidates) {
    if (!c || MediaRecorder.isTypeSupported(c)) return c;
  }
  return null;
}
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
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
  const [copyFailed, setCopyFailed] = useState<number | null>(null);
  const loadingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const analyserSrcRef = useRef<MediaElementAudioSourceNode | null>(null);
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
  const recorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const unlockedAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const speakQueueRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamDoneRef = useRef(true);
  const voiceLevelRef = useRef(0);
  const [warOpen, setWarOpen] = useState(false);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { voiceOpenRef.current = voiceOpen; }, [voiceOpen]);
  function setMoodFor(m: Mood, ms = 4500) {
    setMood(m);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }
  useEffect(() => {
    const t = setTimeout(() => setMood((m) => (m === "idle" ? "sleepy" : m)), 90000);
    return () => clearTimeout(t);
  }, [messages]);
  useEffect(() => {
    // No remembered-person greeting: clear any profile stored by older versions.
    try {
      localStorage.removeItem("cutebot-profiles-v1");
      localStorage.removeItem("cutebot-active-profile");
      if (localStorage.getItem("cutebot-theme") === "dark") setDark(true);
    } catch { /* private mode */ }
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
    try { localStorage.setItem("cutebot-theme", dark ? "dark" : "light"); } catch { /* private mode */ }
  }, [dark]);
  // Auto-grow composer up to its CSS max-height.
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, [input]);

  useEffect(() => {
    // Scroll ONLY the chat pane. scrollIntoView() also scrolls the page,
    // which pushed the header/bot off-screen once chat started.
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = toRoman(text.trim()); // chat always shown in Roman/English
    if (!question || loadingRef.current) return;
    loadingRef.current = true;
    const history: Message[] = [...messages, { role: "user", content: question }];
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    const prevUser = [...messages].reverse().find((m) => m.role === "user");
    const isRepeat = !!prevUser && norm(prevUser.content) === norm(question);
    // Roast name anywhere in history (incl. assistant greeting) wins for mood.
    const roastMode = [...messages, { role: "user" as const, content: question }].some((m) => /\b(ahsan|ahsaan|aman|amaan|jassim|jasim|jaseem|tawkeer|tawqir|tauqeer|haseeb|hasib|zuhaib|zohaib|shariq|sharik|yawer|yawar|yaawar|yaver|muneeb|munib|faiq|faik|irtiza|irteza|khalid|mahbeer|mahbir)\b/i.test(m.content));
    const familyMode = !roastMode && [...messages, { role: "user" as const, content: question }].some((m) => m.role === "user" && /\b(javeed|javed|mudasir|mudassir|tabish|taabish|waseem|wasim|vasim|siraj)\b/i.test(m.content));
    const isRude = !familyMode && /harami|sale|saale|beadab|gadha|nalayak|bakwaas|chup|pagal|bewakoof|teri maa|khopchi|bhosd|bosd|gaali de|dum nahi/i.test(question);
    const userMood = detectMood(question);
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
        body: JSON.stringify({ messages: history }),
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
        answer = toRoman(answer + decoder.decode(chunk.value, { stream: true }));
        if (familyMode || (!isRepeat && !isRude)) setMood("talking");
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMoodFor("sad");
        setInput(question);
        setMessages([...history, { role: "assistant", content: "Abhi AI busy hai bhidu, ek minute ruk ke phir bhej." }]);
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
        ? "Rok diya. Sawal neeche wapas rakh diya hai, Send dabake phir bhej sakte ho."
        : "Network ya server me gadbad hai bhidu. Sawal neeche wapas rakh diya hai, phir try karo.";
      setMoodFor("sad");
      if (!answer) setInput(question);
      setMessages([...history, { role: "assistant", content: answer ? `${answer}\n\n[${msg}]` : msg }]);
    } finally {
      clearTimeout(timeout);
      abortRef.current = null;
      loadingRef.current = false;
      setLoading(false);
    }
  }


  function stopVoiceAll() {
    voiceGenRef.current += 1;
    try { recogRef.current?.abort(); } catch {}
    recogRef.current = null;
    try { if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop(); } catch {}
    recorderRef.current = null;
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    micStreamRef.current = null;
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
      signal: AbortSignal.timeout(12000),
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
          let revealed = false;
          const doReveal = () => { if (!revealed) { revealed = true; base = reveal(chunk.text); setVoiceState("speaking"); setMood("talking"); } };
          const words = chunk.text.trim().split(/\s+/).length;
          const levelIv = setInterval(() => { voiceLevelRef.current = 0.3 + Math.random() * 0.6; }, 90);
          // Some browsers never fire onstart/onend for fallback voices:
          // reveal the text anyway so the reply is never invisible.
          const revealTimer = setTimeout(doReveal, 1200);
          const doneTimer = setTimeout(() => { doReveal(); clearInterval(levelIv); voiceLevelRef.current = 0; resolve(); }, 20000);
          u.onstart = () => { clearTimeout(revealTimer); doReveal(); };
          u.onboundary = (e: any) => {
            const upto = clean.slice(0, e.charIndex ?? 0).trim();
            setVoiceWord(base + (upto ? upto.split(/\s+/).length - 1 : 0));
          };
          u.onend = u.onerror = () => {
            clearTimeout(revealTimer); clearTimeout(doneTimer);
            doReveal();
            clearInterval(levelIv); voiceLevelRef.current = 0;
            setVoiceWord(base + words - 1);
            resolve();
          };
          window.speechSynthesis.speak(u);
        });
        return;
      }
      const url = URL.createObjectURL(blob);
      // Reuse the element unlocked by the user's tap — iOS blocks fresh
      // Audio() playback that starts after an async fetch.
      const audio = unlockedAudioRef.current ?? new Audio();
      audio.src = url;
      audioRef.current = audio;
      let levelRaf = 0;
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (!audioCtxRef.current) audioCtxRef.current = new AC();
        const actx = audioCtxRef.current;
        const analyser = actx.createAnalyser();
        analyser.fftSize = 256;
        // createMediaElementSource may run only ONCE per element; closing
        // the context afterwards silences every later reply. Reuse both.
        if (!analyserSrcRef.current) analyserSrcRef.current = actx.createMediaElementSource(audio);
        analyserSrcRef.current.connect(analyser);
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
          audio.removeAttribute("src");
          resolve();
        };
        let revealedAudio = false;
        const revealOnce = () => { if (!revealedAudio) { revealedAudio = true; base = reveal(chunk.text); } };
        audio.onplaying = () => { revealOnce(); setVoiceState("speaking"); setMood("talking"); };
        setTimeout(revealOnce, 2500); // never leave reply text invisible
        audio.play().catch(() => { revealOnce(); resolve(); });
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
    const q = toRoman(question.trim()); if (!q) { setVoiceState("idle"); return; }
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
      const m = pending.match(/^[^.!?\u0964]+[.!?\u0964]+["']?\s*/)
        || (chunks === 0 && pending.length > 70 ? pending.match(/^[^,;:]{25,90}[,;:]\s*/) : null);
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
        body: JSON.stringify({ messages: history, voice: true }), signal: controller.signal });
      if (!res.ok || !res.body) throw new Error("busy");
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      for (;;) {
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Stream timed out")), 20000)),
        ]);
        if (chunk.done) break;
        const piece = toRoman(decoder.decode(chunk.value, { stream: true }));
        answer += piece;
        pending += piece;
        flushSentences(false); // first sentence -> TTS while rest streams
      }
      flushSentences(true);
      if (!answer.trim()) pipe.push("AI busy hai, phir se bolo.");
      // If speech reveal never happened, show the full text in chat anyway.
      setTimeout(() => {
        if (voiceGenRef.current === gen && answer.trim()) {
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last?.role === "assistant" && !last.content.trim()) {
              return [...prev.slice(0, -1), { role: "assistant", content: answer.trim() }];
            }
            return prev;
          });
        }
      }, 6000);
      streamDoneRef.current = true;
      await pipe.finish();
      if (voiceOpenRef.current && voiceGenRef.current === gen) {
        setMoodFor(detectMood(answer || "sad"), 3500);
        maybeListenAgain();
      }
    } catch {
      if (voiceOpenRef.current && voiceGenRef.current === gen) {
        setVoiceReply("Kuch gadbad ho gayi, phir se bolo."); setVoiceState("idle"); setMood("sad");
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant" && !last.content.trim()) {
            return [...prev.slice(0, -1), { role: "assistant", content: "Kuch gadbad ho gayi, phir se bolo." }];
          }
          return prev;
        });
      }
    } finally {
      clearTimeout(timeout); streamDoneRef.current = true; voiceAbortRef.current = null;
    }
  }

  async function startRecording() {
    const mime = recorderMime();
    if (mime === null) {
      setVoiceState("error");
      setVoiceText("Is browser me mic record nahi ho raha. Safari/Chrome update karke phir mic dabao, ya text chat use karo.");
      return;
    }
    try { window.speechSynthesis?.cancel(); } catch {}
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    speakQueueRef.current = 0;
    let stream = micStreamRef.current;
    if (!stream || stream.getTracks().every(t => t.readyState === "ended")) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        micStreamRef.current = stream;
      } catch {
        setVoiceState("error");
        setVoiceText("Mic permission band hai — iPhone Settings > Safari > Microphone me Allow karo, phir mic dabao.");
        return;
      }
    }
    if (!voiceOpenRef.current) return;
    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 64000 }) : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    recorderRef.current = recorder;
    const gen = voiceGenRef.current;
    let heardSpeech = false;
    let silenceMs = 0;
    let lastTick = performance.now();
    let levelIv: ReturnType<typeof setInterval> | null = null;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (AC) {
        if (!audioCtxRef.current) audioCtxRef.current = new AC();
        const ctx = audioCtxRef.current;
        void ctx.resume();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        levelIv = setInterval(() => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / data.length);
          voiceLevelRef.current = Math.min(1, rms * 4);
          const now = performance.now();
          if (rms > 0.035) { heardSpeech = true; silenceMs = 0; }
          else if (heardSpeech) {
            silenceMs += now - lastTick;
            if (silenceMs > 1300 && recorder.state === "recording") recorder.stop(); // auto-send on silence
          }
          lastTick = now;
        }, 90);
      }
    } catch { /* level/silence detection optional; tap-to-stop still works */ }
    const maxTimer = setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 25000);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = async () => {
      clearTimeout(maxTimer);
      if (levelIv) clearInterval(levelIv);
      voiceLevelRef.current = 0;
      if (recorderRef.current === recorder) recorderRef.current = null;
      if (!voiceOpenRef.current || voiceGenRef.current !== gen) return;
      const blob = new Blob(chunks, { type: recorder.mimeType || mime || "audio/mp4" });
      if (blob.size < 1200) { setVoiceState("idle"); setMood("idle"); setVoiceText("Kuch suna nahi, mic dabake phir bolo."); return; }
      setVoiceState("thinking"); setMood("thinking"); setVoiceText("Sun liya, samajh raha hoon…");
      try {
        const form = new FormData();
        form.append("audio", blob, blob.type.includes("mp4") ? "voice.m4a" : "voice.webm");
        const res = await fetch("/api/stt", { method: "POST", body: form });
        const data = await res.json().catch(() => ({}));
        const text = toRoman(String(data.text ?? "").trim());
        if (!voiceOpenRef.current || voiceGenRef.current !== gen) return;
        if (text) sendVoice(text);
        else { setVoiceState("idle"); setMood("idle"); setVoiceText("Samajh nahi aaya, mic dabake phir bolo."); }
      } catch {
        if (voiceOpenRef.current) { setVoiceState("idle"); setMood("idle"); setVoiceText("Network gadbad, mic dabake phir bolo."); }
      }
    };
    setVoiceText(""); setVoiceReply(""); setVoiceState("listening"); setMood("listening");
    try { recorder.start(250); } catch { setVoiceState("idle"); }
  }

  function startListening() {
    unlockAudio();
    const Ctor = speechCtor();
    if (!Ctor) { void startRecording(); return; }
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
      setVoiceText(toRoman((finalText + interim).trim())); // transcript display Roman only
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

  function unlockAudio() {
    // Must run inside the tap handler: unlocks playback on iOS Safari.
    try {
      if (!unlockedAudioRef.current) unlockedAudioRef.current = new Audio();
      const a = unlockedAudioRef.current;
      a.src = SILENT_WAV;
      void a.play().then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
    } catch { /* ignore */ }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (AC && !audioCtxRef.current) audioCtxRef.current = new AC();
      void audioCtxRef.current?.resume();
    } catch { /* ignore */ }
    try { window.speechSynthesis?.getVoices(); } catch {}
    // Warm chat + TTS + STT functions so first reply is not a cold start.
    fetch("/api/chat").catch(() => {});
    fetch("/api/tts").catch(() => {});
    fetch("/api/stt").catch(() => {});
  }
  function openVoice() {
    unlockAudio();
    setVoiceOpen(true); setVoiceText(""); setVoiceReply(""); setMood("idle");
    // No "not supported" dead end: SpeechRecognition (Chrome) OR
    // MediaRecorder + server transcription (iPhone Safari).
    if (!speechCtor() && recorderMime() === null) {
      setVoiceState("error");
      setVoiceText("Is browser me mic record nahi ho raha. Safari/Chrome update karke phir mic dabao, ya text chat use karo.");
      return;
    }
    setVoiceState("idle");
  }
  function voiceButtonTap() {
    unlockAudio();
    if (voiceState === "listening") {
      try { recogRef.current?.stop(); } catch {}
      try { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); } catch {}
      return;
    }
    if (voiceState === "speaking" || voiceState === "thinking") {
      // Interrupt: stop talking/thinking and listen right away.
      stopVoiceAll(); streamDoneRef.current = true; startListening(); return;
    }
    startListening();
  }

  async function copy(text: string, index: number) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch { ok = false; }
    }
    if (ok) { setCopied(index); setTimeout(() => setCopied(null), 1500); }
    else { setCopyFailed(index); setTimeout(() => setCopyFailed(null), 2000); }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">CB</div>
          <div className="brand-text">
            <div className="brand-name">CuteBot</div>
            <div className="brand-sub">developed and designed by Zaid</div>
          </div>
        </div>
        <button onClick={() => setDark(!dark)} aria-label="Toggle dark mode" className="icon-btn" title={dark ? "Light mode" : "Dark mode"}>
          {dark ? "☀" : "☾"}
        </button>
      </header>
      <section ref={chatRef} className="chat-scroll">
        <div className="chat-column">
        {messages.length === 0 && (
          <div className="welcome">
            <h1>Assalam-o-alaikum!</h1>
            <p>Main CuteBot hoon. Pehle apna naam batao, phir baat shuru karte hain.</p>
            <div className="chips">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="chip">{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg-row ${m.role}`}>
            {m.role === "assistant" && <div className="msg-avatar" aria-hidden="true">CB</div>}
            <div className={`msg ${m.role}`}>
              {m.content || (loading ? <span className="typing"><i /><i /><i /></span> : "")}
              {m.role === "assistant" && m.content && (
                <div className="msg-actions">
                  <button onClick={() => copy(m.content, i)} className="copy-btn" aria-label="Copy answer">
                    {copied === i ? "✓ Copied" : copyFailed === i ? "Copy nahi hua" : "⧉ Copy"}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        </div>
      </section>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="composer-pill">
          <button type="button" onClick={openVoice} aria-label="Voice mode — bol ke baat karo" title="Voice" className="pill-icon"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/></svg></button>
          <button type="button" onClick={() => { setWarOpen(true); setMood("surprised"); }} aria-label="DevOps War Room game" title="War Room" className="pill-icon war"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4l11 11M20 4L9 15M14 4h6v6M4 14v6h6"/></svg></button>
          <textarea
            ref={textareaRef}
            maxLength={4000}
            value={input}
            onChange={(e) => { setInput(e.target.value); if (e.target.value.trim() && !loading) setMood("listening"); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Message CuteBot…"
            rows={1}
            aria-label="Message CuteBot"
          />
          <button
            type="button"
            onClick={loading ? () => abortRef.current?.abort() : () => send(input)}
            disabled={!loading && !input.trim()}
            aria-label={loading ? "Stop generating" : "Send message"}
            className="send-btn"
          >
            {loading ? "■" : "↑"}
          </button>
        </div>
        <p className="powered-note">CuteBot can make mistakes — verify important answers.</p>
      </form>

      {warOpen && (
        <WarRoom
          onClose={() => { setWarOpen(false); setMood("idle"); }}
          onMood={(m) => setMood(m)}
          onFinish={() => {}}
        />
      )}
      {voiceOpen && (
        <div className="voice-overlay" role="dialog" aria-label="CuteBot voice mode">
          <button className="voice-exit" onClick={exitVoice} aria-label="Exit voice mode">✕ Band karo</button>
          <div className={`voice-orb ${voiceState}`} aria-hidden="true"><span /></div>
          <div className="voice-status">
            {voiceState === "listening" ? "Sun raha hoon… bolo" :
             voiceState === "thinking" ? "Soch raha hoon…" :
             voiceState === "speaking" ? "Bol raha hoon — rokne ke liye mic dabao" :
             voiceState === "error" ? "Mic dabake phir try karo" :
             "Mic dabao aur bolo"}
          </div>
          {voiceState === "error" ? (
            <p className="voice-note">{voiceText || "Mic permission check karke phir mic dabao."}</p>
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
            onClick={voiceButtonTap}
            aria-label={voiceState === "listening" ? "Stop listening" : voiceState === "speaking" ? "Interrupt and talk" : "Tap to talk"}>
            {voiceState === "listening" ? "■" : "🎙"}
          </button>
          <p className="voice-note">Hindi / Hinglish / English — jaise bolo, chalega. Bol ke ruk jao ya mic dabao, jawab aayega. iPhone pe bhi chalega.</p>
        </div>
      )}
    </main>
  );
}
