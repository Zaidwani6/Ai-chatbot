"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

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
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMessages([...history, { role: "assistant", content: "AI is busy, please try again in a moment." }]);
      }
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      const msg = aborted
        ? "Request timed out / stopped. Tap Send to try again."
        : err instanceof Error ? err.message : "Something went wrong";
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
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--accent)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 20 }}>Z</div>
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

      <section style={{ flex: 1, padding: "24px 0" }}>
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
        style={{ position: "sticky", bottom: 0, background: "var(--bg)", padding: "12px 0 20px" }}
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
            style={{ border: "none", borderRadius: 12, padding: "0 20px", minWidth: 96, minHeight: 44, background: "var(--accent)", color: "#fff", fontWeight: 800, fontSize: 15, opacity: 1, visibility: "visible", flexShrink: 0, cursor: "pointer" }}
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
