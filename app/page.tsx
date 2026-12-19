"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
type Mood = "idle" | "listening" | "thinking" | "talking" | "happy" | "angry" | "laugh" | "sad" | "sleepy" | "surprised";
const MOOD_LABEL: Record<Mood, string> = {
  idle: "CuteBot · ready", listening: "Sun raha hai…", thinking: "Soch raha hai…", talking: "Bol raha hai",
  happy: "Khush hai", angry: "Kadak gussa!", laugh: "Has raha hai",
  sad: "Arre, lafda ho gaya", sleepy: "Neend aa rahi hai…", surprised: "Abe ye kya bol diya?!",
};

/* Original premium cute robot — glossy 3D-style SVG, white shell, black glass face.
   Inspired by cute floating-robot references; drawn from scratch, no stock assets. */
function Robot({ mood, compact }: { mood: Mood; compact?: boolean }) {
  const angry = mood === "angry";
  const happyEyes = mood === "happy" || mood === "laugh";
  const sleepy = mood === "sleepy";
  const wink = mood === "talking";
  const mouth =
    angry ? "M168 232 Q200 214 232 232" :
    mood === "sad" ? "M172 238 Q200 218 228 238" :
    mood === "thinking" ? "M182 230 Q200 224 218 230" :
    mood === "listening" ? "M190 226 Q200 218 210 226 Q200 240 190 226 Z" :
    mood === "laugh" ? "M164 220 Q200 262 236 220 Q200 238 164 220 Z" :
    sleepy ? "M188 230 Q200 238 212 230" : mood === "surprised" ? "M188 222 Q200 212 212 222 Q200 244 188 222 Z" :
    "M170 222 Q200 248 230 222";
  const eye = (cx: number, closed: boolean, key: string) =>
    closed ? (
      <path key={key} d={`M${cx - 20} 196 Q${cx} 178 ${cx + 20} 196`} stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" filter="url(#glow)" />
    ) : (
      <g key={key} className="eye" filter="url(#glow)">
        <rect x={cx - 17} y={angry ? 182 : 172} width="34" height={angry ? 24 : 42} rx="11" fill="#ffffff" />
        <rect x={cx - 17} y={angry ? 182 : 172} width="34" height={angry ? 10 : 16} rx="8" fill="#e8f4ff" opacity=".85" />
      </g>
    );
  return (
    <div className={`robot-wrap ${compact ? "compact" : ""}`} aria-label={`CuteBot mood: ${mood}`}>
      <div className="robot-stage">
        <svg className="robot" data-mood={mood} viewBox="0 0 400 360" role="img" aria-label="CuteBot robot">
          <defs>
            <radialGradient id="shell" cx="38%" cy="26%" r="85%">
              <stop offset="0%" stopColor="#ffffff" /><stop offset="45%" stopColor="#f4f5f7" />
              <stop offset="78%" stopColor="#d7d9de" /><stop offset="100%" stopColor="#aeb2ba" />
            </radialGradient>
            <radialGradient id="shellArm" cx="35%" cy="28%" r="85%">
              <stop offset="0%" stopColor="#ffffff" /><stop offset="60%" stopColor="#eef0f2" />
              <stop offset="100%" stopColor="#b4b8c0" />
            </radialGradient>
            <radialGradient id="face" cx="50%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#3a3f47" /><stop offset="45%" stopColor="#17191d" />
              <stop offset="100%" stopColor="#030405" />
            </radialGradient>
            <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity=".95" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000" stopOpacity=".38" />
              <stop offset="70%" stopColor="#000" stopOpacity=".16" />
              <stop offset="100%" stopColor="#000" stopOpacity="0" />
            </radialGradient>
            <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <clipPath id="faceClip"><path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 218 Q296 272 238 278 L162 278 Q104 272 104 218 Z" /></clipPath>
          </defs>

          <ellipse className="robot-shadow" cx="200" cy="330" rx="118" ry="18" fill="url(#floorShadow)" />

          {/* detached oval arms */}
          <g className="arm-l">
            <ellipse cx="52" cy="206" rx="27" ry="46" transform="rotate(38 52 206)" fill="url(#shellArm)" />
            <ellipse cx="42" cy="188" rx="10" ry="24" transform="rotate(38 42 188)" fill="#fff" opacity=".75" filter="url(#soft)" />
          </g>
          <g className="arm-r">
            <ellipse cx="348" cy="206" rx="27" ry="46" transform="rotate(-38 348 206)" fill="url(#shellArm)" />
            <ellipse cx="338" cy="188" rx="10" ry="24" transform="rotate(-38 338 188)" fill="#fff" opacity=".75" filter="url(#soft)" />
          </g>

          <g className="robot-body">
            {/* oval head shell, no ears */}
            <ellipse cx="200" cy="182" rx="126" ry="142" fill="url(#shell)" />
            {/* bottom ambient occlusion + top rim light */}
            <ellipse cx="200" cy="292" rx="92" ry="34" fill="#8f949e" opacity=".35" filter="url(#soft)" />
            <ellipse cx="200" cy="66" rx="78" ry="20" fill="url(#rim)" opacity=".9" />
            <ellipse cx="138" cy="92" rx="52" ry="18" transform="rotate(-14 138 92)" fill="#fff" opacity=".85" filter="url(#soft)" />

            {/* glossy black face */}
            <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 218 Q296 272 238 278 L162 278 Q104 272 104 218 Z" fill="url(#face)" />
            <g clipPath="url(#faceClip)">
              <ellipse cx="158" cy="104" rx="86" ry="30" transform="rotate(-16 158 104)" fill="#fff" opacity=".20" filter="url(#soft)" />
              <ellipse cx="262" cy="258" rx="70" ry="24" transform="rotate(-18 262 258)" fill="#9db4cc" opacity=".14" filter="url(#soft)" />
              <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 132 Q296 98 256 96 L144 96 Q104 98 104 132 Z" fill="#fff" opacity=".07" />
            </g>

            {/* cheeks */}
            <ellipse cx="130" cy="228" rx="15" ry="8" fill="#fff" opacity={angry ? ".10" : ".20"} filter="url(#soft)" />
            <ellipse cx="270" cy="228" rx="15" ry="8" fill="#fff" opacity={angry ? ".10" : ".20"} filter="url(#soft)" />

            {/* eyes */}
            {eye(158, happyEyes || sleepy, "l")}
            {eye(242, happyEyes || sleepy || wink, "r")}
            {angry && <>
              <path d="M132 162 L184 180" stroke="#fff" strokeWidth="10" strokeLinecap="round" filter="url(#glow)" />
              <path d="M268 162 L216 180" stroke="#fff" strokeWidth="10" strokeLinecap="round" filter="url(#glow)" />
            </>}
            {mood === "sad" && <>
              <path d="M134 164 L182 152" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".9" />
              <path d="M266 164 L218 152" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".9" />
            </>}

            {/* mouth */}
            <path className="mouth" d={mouth} stroke="#fff" strokeWidth="9" fill={mood === "laugh" ? "#fff" : "none"} strokeLinecap="round" strokeLinejoin="round" filter="url(#glow)" />

            {mood === "thinking" && <g fill="#111" fontFamily="inherit" fontWeight="900"><circle cx="322" cy="66" r="5" /><circle cx="340" cy="54" r="7" /><circle cx="362" cy="40" r="9" /></g>}
            {sleepy && <text x="322" y="62" fontSize="30" fontWeight="900" fill="#6b7280">z z</text>}
            {angry && <text x="330" y="66" fontSize="40" fontWeight="900" fill="#111">!</text>}
            {mood === "laugh" && <text x="318" y="64" fontSize="26" fontWeight="900" fill="#6b7280">ha!</text>}
            {mood === "surprised" && <text x="330" y="66" fontSize="40" fontWeight="900" fill="#111">?!</text>}
          </g>
        </svg>
      </div>
      <div className="mood-label">{MOOD_LABEL[mood]}</div>
    </div>
  );
}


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
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceText, setVoiceText] = useState("");
  const [voiceReply, setVoiceReply] = useState("");
  const messagesRef = useRef<Message[]>([]);
  const voiceOpenRef = useRef(false);
  const recogRef = useRef<any>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const speakQueueRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamDoneRef = useRef(true);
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
    const isRude = !familyMode && /harami|sale|saale|beadab|gadha|nalayak|bakwaas|chup|pagal|bewakoof|teri maa|khopchi/i.test(question);
    const isFunny = /haha|hehe|lol|😂|🤣|mazak|joke/i.test(question);
    const isSurprised = /wow|kya baat|really|sach me|\?!/i.test(question);
    setMood(!familyMode && (isRepeat || isRude) ? "angry" : isFunny ? "laugh" : isSurprised ? "surprised" : "thinking");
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
        answer += decoder.decode(chunk.value, { stream: true });
        if (familyMode || (!isRepeat && !isRude)) setMood("talking");
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMoodFor("sad");
        setMessages([...history, { role: "assistant", content: "AI is busy, please try again in a moment." }]);
      } else {
        setMoodFor(!familyMode && (isRepeat || isRude) ? "angry" : isFunny || /😂|😎|teri maa|khopchi/i.test(answer) ? "laugh" : isSurprised ? "surprised" : "happy", 6000);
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
  function speakSentence(text: string) {
    const clean = cleanForSpeech(text);
    if (!clean || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(clean);
    const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "hi-IN";
    u.rate = 1.05; u.pitch = 1.0;
    speakQueueRef.current += 1;
    setVoiceState("speaking"); setMood("talking");
    u.onend = u.onerror = () => {
      speakQueueRef.current = Math.max(0, speakQueueRef.current - 1);
      if (speakQueueRef.current === 0) { setMood("idle"); maybeListenAgain(); }
    };
    window.speechSynthesis.speak(u);
  }

  // Natural server voice: ONE request per reply (free quota is small).
  // Falls back to browser voice only if the server voice fails.
  async function speakReply(text: string) {
    const clean = cleanForSpeech(text);
    if (!clean) { maybeListenAgain(); return; }
    setVoiceState("thinking"); setMood("thinking");
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean }) });
      if (!res.ok) throw new Error("tts");
      const blob = await res.blob();
      if (!voiceOpenRef.current) return;
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      speakQueueRef.current = 1;
      setVoiceState("speaking"); setMood("talking");
      audio.onended = audio.onerror = () => {
        URL.revokeObjectURL(url); audioRef.current = null; speakQueueRef.current = 0;
        setMood("idle"); maybeListenAgain();
      };
      await audio.play();
    } catch {
      if (!voiceOpenRef.current) return;
      speakQueueRef.current = 0;
      speakSentence(clean); // browser-voice fallback
      if (speakQueueRef.current === 0) maybeListenAgain();
    }
  }

  async function sendVoice(question: string) {
    const q = question.trim(); if (!q) { setVoiceState("idle"); return; }
    const history: Message[] = [...messagesRef.current, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setVoiceText(q); setVoiceReply(""); setVoiceState("thinking"); setMood("thinking");
    streamDoneRef.current = false;
    const controller = new AbortController(); voiceAbortRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45000);
    let answer = "";
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, voice: true }), signal: controller.signal });
      if (!res.ok || !res.body) throw new Error("busy");
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        answer += decoder.decode(chunk.value, { stream: true });
        setMessages([...history, { role: "assistant", content: answer }]);
        setVoiceReply(answer);
      }
      if (answer.trim()) await speakReply(answer);
      else { setVoiceReply("AI is busy, phir se bolo."); await speakReply("AI busy hai, phir se bolo."); }
    } catch {
      if (voiceOpenRef.current) { setVoiceReply("Kuch gadbad ho gayi, phir se bolo."); setVoiceState("idle"); setMood("sad"); }
    } finally {
      clearTimeout(timeout); streamDoneRef.current = true; voiceAbortRef.current = null;
      if (speakQueueRef.current === 0 && voiceOpenRef.current) maybeListenAgain();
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
    setVoiceOpen(true); setVoiceText(""); setVoiceReply("");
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

      <div className="bot-sticky"><Robot mood={mood} compact={messages.length > 0} /></div>
      <section ref={chatRef} className="chat-scroll">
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
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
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

      {voiceOpen && (
        <div className="voice-overlay" role="dialog" aria-label="CuteBot voice mode">
          <button className="voice-exit" onClick={exitVoice} aria-label="Exit voice mode">✕ Band karo</button>
          <Robot mood={mood} />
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
              {voiceReply && <p className="voice-reply">{voiceReply}</p>}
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
