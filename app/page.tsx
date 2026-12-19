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
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: answer }]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setMessages([...history, { role: "assistant", content: `Sorry — ${msg}` }]);
    } finally {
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
            type="submit"
            disabled={loading || !input.trim()}
            style={{ border: "none", borderRadius: 12, padding: "0 20px", background: "var(--accent)", color: "#fff", fontWeight: 700, fontSize: 15, opacity: loading || !input.trim() ? 0.5 : 1 }}
          >
            {loading ? "…" : "Send"}
          </button>
        </div>
        <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 12, marginTop: 10 }}>
          Powered by Google Gemini · Answers can be wrong — verify before using in production.
        </p>
      </form>
    </main>
  );
}
