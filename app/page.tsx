"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
type Mood = "idle" | "thinking" | "talking" | "happy" | "angry" | "laugh" | "sad" | "sleepy";
const MOOD_LABEL: Record<Mood, string> = {
  idle: "Aflatoon · ready", thinking: "Soch raha hai…", talking: "Bol raha hai",
  happy: "Khush hai", angry: "Kadak gussa!", laugh: "Has raha hai",
  sad: "Arre, lafda ho gaya", sleepy: "Neend aa rahi hai…",
};

/* Original cute robot, drawn in SVG — white body, black face screen. */
function Robot({ mood }: { mood: Mood }) {
  const angry = mood === "angry";
  const closed = mood === "laugh" || mood === "sleepy" || mood === "happy";
  const mouth =
    mood === "angry" ? "M82 108 Q100 98 118 108" :
    mood === "sad" ? "M84 112 Q100 100 116 112" :
    mood === "thinking" ? "M88 108 L112 108" :
    mood === "laugh" ? "M80 102 Q100 124 120 102 Q100 112 80 102" :
    "M82 104 Q100 118 118 104";
  return (
    <div className="robot-wrap" aria-label={`Robot mood: ${mood}`}>
      <svg className="robot" data-mood={mood} viewBox="0 0 200 185" role="img">
        <defs>
          <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#cfd1d4" />
          </linearGradient>
          <radialGradient id="face" cx="50%" cy="38%" r="75%">
            <stop offset="0%" stopColor="#2b2d30" /><stop offset="100%" stopColor="#050607" />
          </radialGradient>
        </defs>
        <ellipse cx="100" cy="172" rx="52" ry="8" fill="rgba(0,0,0,.22)" />
        <circle cx="34" cy="82" r="17" fill="url(#body)" stroke="#a9abad" />
        <circle cx="166" cy="82" r="17" fill="url(#body)" stroke="#a9abad" />
        <circle cx="34" cy="82" r="7" fill="#111" /><circle cx="166" cy="82" r="7" fill="#111" />
        <path d="M42 128 Q18 142 26 158 Q34 168 50 150" fill="url(#body)" stroke="#a9abad" strokeWidth="2" />
        <g className="arm-r"><path d="M158 122 Q186 104 180 84 Q172 74 158 96" fill="url(#body)" stroke="#a9abad" strokeWidth="2" /></g>
        <rect x="42" y="24" width="116" height="118" rx="52" fill="url(#body)" stroke="#a9abad" strokeWidth="2" />
        <line x1="100" y1="24" x2="100" y2="10" stroke="#888" strokeWidth="4" strokeLinecap="round" />
        <circle cx="100" cy="8" r="6" fill="#111" />
        <rect x="56" y="42" width="88" height="82" rx="38" fill="url(#face)" />
        {closed ? (
          <>
            <path d="M68 84 Q78 74 88 84" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M112 84 Q122 74 132 84" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse className="eye" cx="78" cy="80" rx="7" ry={angry ? 5 : 10} fill="#fff" />
            <ellipse className="eye" cx="122" cy="80" rx="7" ry={angry ? 5 : 10} fill="#fff" />
          </>
        )}
        {angry && <>
          <path d="M66 64 L90 74" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M134 64 L110 74" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </>}
        <path className="mouth" d={mouth} stroke="#fff" strokeWidth="5" fill={mood === "laugh" ? "#fff" : "none"} strokeLinecap="round" />
        <ellipse cx="66" cy="98" rx="7" ry="4" fill="rgba(255,255,255,.35)" />
        <ellipse cx="134" cy="98" rx="7" ry="4" fill="rgba(255,255,255,.35)" />
        <rect x="72" y="142" width="56" height="24" rx="12" fill="url(#body)" stroke="#a9abad" />
        <circle cx="100" cy="154" r="6" fill="#111" />
        {mood === "thinking" && <text x="152" y="36" fontSize="22" fontWeight="800" fill="#111">…</text>}
        {mood === "sleepy" && <text x="150" y="34" fontSize="18" fontWeight="800" fill="#555">z z</text>}
        {angry && <text x="146" y="34" fontSize="20" fontWeight="900" fill="#111">!</text>}
      </svg>
      <div className="mood-label">{MOOD_LABEL[mood]}</div>
    </div>
  );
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
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    const history: Message[] = [...messages, { role: "user", content: question }];
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    const prevUser = [...messages].reverse().find((m) => m.role === "user");
    const isRepeat = !!prevUser && norm(prevUser.content) === norm(question);
    setMood(isRepeat ? "angry" : "thinking");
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
        if (!isRepeat) setMood("talking");
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMoodFor("sad");
        setMessages([...history, { role: "assistant", content: "AI is busy, please try again in a moment." }]);
      } else {
        setMoodFor(isRepeat ? "angry" : /😂|😎|teri maa|khopchi/i.test(answer) ? "laugh" : "happy");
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

  function copy(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopied(index);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: "0 20px", minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 0 14px", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--text)", color: "var(--card)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 20 }}>Z</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 19, letterSpacing: -0.3 }}>Zaid AI Assistant</div>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>DevOps · AWS Cloud · Linux · CI/CD</div>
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

      <Robot mood={mood} />
      <section style={{ flex: 1, padding: "12px 0 24px" }}>
        {messages.length === 0 && (
          <div>
            <h1 style={{ fontSize: 34, letterSpacing: -0.8, lineHeight: 1.15 }}>
              Ask me anything about <span style={{ color: "var(--accent)" }}>DevOps &amp; Cloud</span>
            </h1>
            <p style={{ color: "var(--muted)", margin: "12px 0 24px", fontSize: 16, lineHeight: 1.55 }}>
              Built by Zaid Javeed with Next.js + Google Gemini, deployed on Vercel.
              Try a suggested prompt or type your own question.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  style={{ textAlign: "left", border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", borderRadius: 14, padding: "14px 16px", fontSize: 14, lineHeight: 1.45, boxShadow: "var(--shadow)" }}
                >
                  <span style={{ color: "var(--accent)", fontWeight: 700 }}>→ </span>{s}
                </button>
              ))}
            </div>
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
        <div ref={bottomRef} />
      </section>

      <form
        onSubmit={(e) => { e.preventDefault(); send(input); }}
        style={{ position: "sticky", bottom: 0, background: "transparent", padding: "12px 0 20px" }}
      >
        <div style={{ display: "flex", gap: 10, border: "1px solid var(--border)", borderRadius: 16, padding: 8, background: "var(--card)", boxShadow: "var(--shadow)" }}>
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
        <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 12, marginTop: 10 }}>
          Powered by Google Gemini · Answers can be wrong — verify before using in production.
        </p>
      </form>
    </main>
  );
}
