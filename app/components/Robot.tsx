"use client";

import { useEffect, useId, useRef } from "react";

export type Mood =
  | "idle" | "listening" | "thinking" | "talking" | "happy" | "angry"
  | "laugh" | "sad" | "sleepy" | "surprised" | "wink" | "love"
  | "confused" | "smirk" | "excited" | "proud" | "shy" | "dizzy";

export const MOOD_LABEL: Record<Mood, string> = {
  idle: "CuteBot · ready",
  listening: "Sun raha hai…",
  thinking: "Soch raha hai…",
  talking: "Bol raha hai",
  happy: "Khush hai",
  angry: "Kadak gussa!",
  laugh: "Has raha hai",
  sad: "Arre, lafda ho gaya",
  sleepy: "Neend aa rahi hai…",
  surprised: "Abe ye kya bol diya?!",
  wink: "Samajh gaya 😉",
  love: "Dil khush kar diya",
  confused: "Ye kya scene hai?",
  smirk: "Roast mode on",
  excited: "Full energy!",
  proud: "Kaam ho gaya!",
  shy: "Arre, sharma gaya",
  dizzy: "Chakkar aa gaya…",
};

const PARTICLES: Partial<Record<Mood, string[]>> = {
  love: ["♥", "♥", "♡", "♥", "♡"],
  excited: ["✦", "✧", "✦", "✧", "✦"],
  proud: ["★", "✦", "★", "✧", "★"],
  happy: ["✦", "·", "✧", "·", "✦"],
  laugh: ["✦", "ha", "✧", "ha", "✦"],
  sleepy: ["z", "z", "Z", "z", "Z"],
  shy: ["♡", "·", "♡", "·", "♡"],
  wink: ["✦", "·", "✧", "·", "✦"],
  smirk: ["✦", "·", "✧", "·", "✦"],
  surprised: ["!", "?", "!", "?", "!"],
  confused: ["?", "·", "?", "·", "?"],
};

const MOUTH: Record<Mood, string> = {
  idle:      "M172 224 C186 240, 214 240, 228 224 C214 232, 186 232, 172 224 Z",
  listening: "M192 227 C196 221, 204 221, 208 227 C204 234, 196 234, 192 227 Z",
  thinking:  "M184 232 C194 226, 206 236, 216 230 C206 238, 194 238, 184 232 Z",
  talking:   "M184 223 C193 216, 207 216, 216 223 C213 240, 187 240, 184 223 Z",
  happy:     "M166 220 C184 248, 216 248, 234 220 C216 234, 184 234, 166 220 Z",
  angry:     "M170 240 C186 224, 214 224, 230 240 C214 232, 186 232, 170 240 Z",
  laugh:     "M160 218 C180 260, 220 260, 240 218 C218 236, 182 236, 160 218 Z",
  sad:       "M174 242 C188 226, 212 226, 226 242 C212 234, 188 234, 174 242 Z",
  sleepy:    "M190 230 C196 224, 204 224, 210 230 C204 238, 196 238, 190 230 Z",
  surprised: "M186 220 C194 210, 206 210, 214 220 C212 244, 188 244, 186 220 Z",
  wink:      "M174 228 C192 242, 216 240, 230 220 C214 232, 190 234, 174 228 Z",
  love:      "M170 222 C186 246, 214 246, 230 222 C214 234, 186 234, 170 222 Z",
  confused:  "M176 234 C186 224, 196 240, 206 230 C214 222, 222 232, 228 228 C212 242, 188 244, 176 234 Z",
  smirk:     "M172 234 C194 242, 220 236, 234 216 C216 230, 192 232, 172 234 Z",
  excited:   "M162 218 C182 254, 218 254, 238 218 C216 234, 184 234, 162 218 Z",
  proud:     "M170 226 C188 244, 214 244, 232 222 C214 234, 188 236, 170 226 Z",
  shy:       "M182 228 C192 238, 208 238, 218 228 C206 234, 194 234, 182 228 Z",
  dizzy:     "M174 236 C184 226, 194 242, 204 232 C212 224, 220 238, 228 230 C212 244, 188 246, 174 236 Z",
};

const BROWS: Record<Mood, [string, string]> = {
  idle:      ["M136 158 C148 150, 168 150, 180 158", "M220 158 C232 150, 252 150, 264 158"],
  listening: ["M136 154 C148 146, 168 146, 180 154", "M220 154 C232 146, 252 146, 264 154"],
  thinking:  ["M136 162 C148 156, 168 154, 180 150", "M220 150 C234 144, 252 146, 264 154"],
  talking:   ["M136 156 C148 148, 168 148, 180 156", "M220 156 C232 148, 252 148, 264 156"],
  happy:     ["M136 152 C148 144, 168 144, 180 152", "M220 152 C232 144, 252 144, 264 152"],
  angry:     ["M134 148 C150 156, 168 164, 182 172", "M266 148 C250 156, 232 164, 218 172"],
  laugh:     ["M136 150 C148 142, 168 142, 180 150", "M220 150 C232 142, 252 142, 264 150"],
  sad:       ["M136 168 C148 156, 168 150, 180 148", "M220 148 C232 150, 252 156, 264 168"],
  sleepy:    ["M138 164 C150 158, 166 158, 178 164", "M222 164 C234 158, 250 158, 262 164"],
  surprised: ["M136 146 C148 138, 168 138, 180 146", "M220 146 C232 138, 252 138, 264 146"],
  wink:      ["M136 154 C148 146, 168 146, 180 154", "M220 160 C232 154, 252 154, 264 160"],
  love:      ["M136 152 C148 144, 168 144, 180 152", "M220 152 C232 144, 252 144, 264 152"],
  confused:  ["M136 148 C148 142, 168 144, 180 152", "M220 164 C232 158, 252 158, 264 164"],
  smirk:     ["M136 160 C148 154, 168 154, 180 160", "M220 148 C232 142, 252 144, 264 152"],
  excited:   ["M136 148 C148 140, 168 140, 180 148", "M220 148 C232 140, 252 140, 264 148"],
  proud:     ["M136 152 C148 146, 168 146, 180 152", "M220 152 C232 146, 252 146, 264 152"],
  shy:       ["M138 160 C150 152, 166 152, 178 160", "M222 160 C234 152, 250 152, 262 160"],
  dizzy:     ["M136 156 C148 148, 168 162, 180 154", "M220 154 C232 162, 252 148, 264 156"],
};

function heartPath(cx: number, cy: number, s: number) {
  return `M${cx} ${cy + s * 0.85} C${cx - s * 1.25} ${cy} ${cx - s * 0.72} ${cy - s} ${cx} ${cy - s * 0.38} C${cx + s * 0.72} ${cy - s} ${cx + s * 1.25} ${cy} ${cx} ${cy + s * 0.85} Z`;
}
function starPath(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${i === 0 ? "M" : "L"}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ") + " Z";
}

function Eye({ cx, mood, side, glowId }: { cx: number; mood: Mood; side: "l" | "r"; glowId: string }) {
  const cy = 193;
  const arcUp = <path d={`M${cx - 21} ${cy + 4} Q${cx} ${cy - 20} ${cx + 21} ${cy + 4}`} stroke="#fff" strokeWidth="11" fill="none" strokeLinecap="round" filter={`url(#${glowId})`} />;
  const arcDown = <path d={`M${cx - 20} ${cy - 6} Q${cx} ${cy + 12} ${cx + 20} ${cy - 6}`} stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" filter={`url(#${glowId})`} />;

  if (mood === "love") return <path className="eye-pop" d={heartPath(cx, cy, 19)} fill="#fff" filter={`url(#${glowId})`} />;
  if (mood === "excited") return <path className="eye-pop" d={starPath(cx, cy, 21)} fill="#fff" filter={`url(#${glowId})`} />;
  if (mood === "happy" || mood === "laugh" || mood === "proud") return arcUp;
  if (mood === "smirk" && side === "r") return arcUp;
  if (mood === "sleepy" || mood === "shy") return arcDown;
  if (mood === "wink" && side === "r") return arcUp;
  if (mood === "dizzy") {
    return side === "l" ? (
      <g className="eye-spin" filter={`url(#${glowId})`}>
        <path d={`M${cx} ${cy} m-4 0 a4 4 0 1 1 4 4 a8 8 0 1 1 -8 -8 a13 13 0 1 1 13 13 a18 18 0 1 1 -18 -18`} stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
    ) : (
      <g filter={`url(#${glowId})`} stroke="#fff" strokeWidth="10" strokeLinecap="round">
        <path d={`M${cx - 15} ${cy - 15} L${cx + 15} ${cy + 15}`} /><path d={`M${cx + 15} ${cy - 15} L${cx - 15} ${cy + 15}`} />
      </g>
    );
  }
  if (mood === "surprised" || mood === "confused") {
    const r = mood === "surprised" ? 20 : side === "l" ? 19 : 12;
    const dy = mood === "confused" && side === "r" ? 7 : 0;
    return (
      <g className="eye" filter={`url(#${glowId})`}>
        <circle cx={cx} cy={cy + dy} r={r} fill="#fff" />
        <circle cx={cx + (mood === "confused" ? 5 : 0)} cy={cy + dy + 2} r={r * 0.38} fill="#111" />
        <circle cx={cx - 5} cy={cy + dy - 6} r="4" fill="#fff" opacity=".9" />
      </g>
    );
  }
  const angry = mood === "angry";
  const half = mood === "smirk" || mood === "sad";
  const h = angry ? 24 : half ? 26 : 44;
  const y = angry ? cy - 8 : half ? cy - 6 : cy - 22;
  const lookUp = mood === "thinking" ? -5 : 0;
  return (
    <g className="eye" filter={`url(#${glowId})`}>
      <rect x={cx - 17} y={y + lookUp} width="34" height={h} rx="12" fill="#ffffff" />
      <rect x={cx - 17} y={y + lookUp} width="34" height={Math.min(15, h * 0.45)} rx="8" fill="#e8f4ff" opacity=".85" />
      <circle cx={cx + 6} cy={y + lookUp + 10} r="4.5" fill="#fff" />
      {half && <rect x={cx - 18} y={y + lookUp - 3} width="36" height="9" rx="4" fill="#0b0c0e" opacity=".88" />}
    </g>
  );
}

/* Original premium cute robot — glossy 3D-style SVG, white oval shell (no ears),
   black glass face, rich chat-driven expressions. Drawn from scratch. */
export default function Robot({ mood, compact, pulse = 0 }: { mood: Mood; compact?: boolean; pulse?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const stageRef = useRef<HTMLDivElement>(null);

  // Eye-tracking: pupils/face follow cursor or touch, head tilts a touch.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let raf = 0;
    const move = (x: number, y: number) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / (window.innerWidth / 2)));
        const dy = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / (window.innerHeight / 2)));
        el.style.setProperty("--gaze-x", `${(dx * 7).toFixed(1)}px`);
        el.style.setProperty("--gaze-y", `${(dy * 5).toFixed(1)}px`);
        el.style.setProperty("--tilt", `${(dx * 3.2).toFixed(2)}deg`);
      });
    };
    const onMouse = (e: MouseEvent) => move(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); };
    window.addEventListener("mousemove", onMouse, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("mousemove", onMouse); window.removeEventListener("touchmove", onTouch); };
  }, []);

  const particles = PARTICLES[mood] ?? [];
  const blush = mood === "shy" || mood === "love" ? 0.55 : mood === "angry" ? 0.08 : 0.2;
  const openMouth = ["laugh", "excited", "talking", "surprised", "happy", "love", "listening"].includes(mood);

  return (
    <div className={`robot-wrap ${compact ? "compact" : ""}`} aria-label={`CuteBot mood: ${mood}`}>
      <div className="robot-stage" ref={stageRef} data-mood={mood}>
        <div className="robot-aura" aria-hidden="true" />
        {pulse > 0 && <span key={pulse} className="send-ring" aria-hidden="true" />}
        {particles.map((p, i) => (
          <span key={`${mood}-${i}`} className={`particle p${i}`} aria-hidden="true">{p}</span>
        ))}
        <svg className="robot" data-mood={mood} viewBox="0 0 400 360" role="img" aria-label="CuteBot robot">
          <defs>
            <radialGradient id={`shell${uid}`} cx="38%" cy="24%" r="88%">
              <stop offset="0%" stopColor="#ffffff" /><stop offset="42%" stopColor="#f5f6f8" />
              <stop offset="76%" stopColor="#d8dade" /><stop offset="100%" stopColor="#a9adb6" />
            </radialGradient>
            <radialGradient id={`arm${uid}`} cx="35%" cy="26%" r="88%">
              <stop offset="0%" stopColor="#ffffff" /><stop offset="58%" stopColor="#eef0f2" />
              <stop offset="100%" stopColor="#adb1ba" />
            </radialGradient>
            <radialGradient id={`face${uid}`} cx="50%" cy="28%" r="82%">
              <stop offset="0%" stopColor="#3d424b" /><stop offset="42%" stopColor="#17191d" />
              <stop offset="100%" stopColor="#020304" />
            </radialGradient>
            <linearGradient id={`rim${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity=".95" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={`shadow${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000" stopOpacity=".4" />
              <stop offset="68%" stopColor="#000" stopOpacity=".16" />
              <stop offset="100%" stopColor="#000" stopOpacity="0" />
            </radialGradient>
            <filter id={`glow${uid}`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id={`soft${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <clipPath id={`faceClip${uid}`}>
              <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 218 Q296 272 238 278 L162 278 Q104 272 104 218 Z" />
            </clipPath>
          </defs>

          <ellipse className="robot-shadow" cx="200" cy="332" rx="120" ry="18" fill={`url(#shadow${uid})`} />
          <ellipse cx="200" cy="326" rx="82" ry="10" fill="#fff" opacity=".28" filter={`url(#soft${uid})`} />

          {/* detached oval arms with little hands */}
          <g className="arm-l">
            <ellipse cx="50" cy="208" rx="27" ry="47" transform="rotate(38 50 208)" fill={`url(#arm${uid})`} />
            <ellipse cx="40" cy="190" rx="10" ry="25" transform="rotate(38 40 190)" fill="#fff" opacity=".8" filter={`url(#soft${uid})`} />
            <circle cx="76" cy="240" r="13" fill={`url(#arm${uid})`} />
          </g>
          <g className="arm-r">
            <ellipse cx="350" cy="208" rx="27" ry="47" transform="rotate(-38 350 208)" fill={`url(#arm${uid})`} />
            <ellipse cx="340" cy="190" rx="10" ry="25" transform="rotate(-38 340 190)" fill="#fff" opacity=".8" filter={`url(#soft${uid})`} />
            <circle cx="324" cy="240" r="13" fill={`url(#arm${uid})`} />
          </g>

          <g className="robot-body">
            {/* oval head shell, no ears */}
            <ellipse cx="200" cy="182" rx="126" ry="142" fill={`url(#shell${uid})`} />
            <ellipse cx="200" cy="182" rx="126" ry="142" fill="none" stroke="#8f959f" strokeOpacity=".45" strokeWidth="2" />
            <path d="M92 238 Q200 306 308 238" fill="none" stroke="#9aa0aa" strokeOpacity=".35" strokeWidth="3" />
            <ellipse cx="200" cy="294" rx="92" ry="32" fill="#878d98" opacity=".34" filter={`url(#soft${uid})`} />
            <ellipse cx="200" cy="64" rx="80" ry="20" fill={`url(#rim${uid})`} opacity=".92" />
            <ellipse cx="136" cy="90" rx="54" ry="17" transform="rotate(-15 136 90)" fill="#fff" opacity=".88" filter={`url(#soft${uid})`} />
            <ellipse cx="292" cy="120" rx="16" ry="58" transform="rotate(14 292 120)" fill="#fff" opacity=".35" filter={`url(#soft${uid})`} />

            {/* glossy black face */}
            <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 218 Q296 272 238 278 L162 278 Q104 272 104 218 Z" fill={`url(#face${uid})`} />
            <g clipPath={`url(#faceClip${uid})`}>
              <ellipse cx="156" cy="102" rx="88" ry="30" transform="rotate(-16 156 102)" fill="#fff" opacity=".2" filter={`url(#soft${uid})`} />
              <ellipse cx="264" cy="258" rx="72" ry="24" transform="rotate(-18 264 258)" fill="#a9c2dc" opacity=".15" filter={`url(#soft${uid})`} />
              <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 134 Q296 98 256 96 L144 96 Q104 98 104 134 Z" fill="#fff" opacity=".08" />
              <rect x="118" y="86" width="10" height="180" rx="5" fill="#fff" opacity=".05" transform="rotate(6 123 176)" />
            </g>
            <path d="M104 118 Q104 84 142 82 L258 82 Q296 84 296 118 L296 218 Q296 272 238 278 L162 278 Q104 272 104 218 Z" fill="none" stroke="#ffffff" strokeOpacity=".14" strokeWidth="2" />

            {/* listening / talking sound arcs */}
            {(mood === "listening" || mood === "talking") && (
              <g className="sound-arcs" fill="none" stroke="#5b6068" strokeWidth="6" strokeLinecap="round">
                <path d="M84 168 Q70 190 84 212" /><path d="M316 168 Q330 190 316 212" />
                <path d="M68 156 Q46 190 68 224" opacity=".55" /><path d="M332 156 Q354 190 332 224" opacity=".55" />
              </g>
            )}

            <g className="face-features" key={mood}>
              {/* cheeks / blush */}
              <ellipse cx="129" cy="228" rx="16" ry="9" fill={mood === "shy" || mood === "love" ? "#f3b8c6" : "#fff"} opacity={blush} filter={`url(#soft${uid})`} />
              <ellipse cx="271" cy="228" rx="16" ry="9" fill={mood === "shy" || mood === "love" ? "#f3b8c6" : "#fff"} opacity={blush} filter={`url(#soft${uid})`} />

              {/* brows */}
              <path className="brow" d={BROWS[mood][0]} stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" filter={`url(#glow${uid})`} opacity={["happy","laugh","love","excited","proud","sleepy","shy"].includes(mood) ? ".4" : ".95"} />
              <path className="brow" d={BROWS[mood][1]} stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" filter={`url(#glow${uid})`} opacity={["happy","laugh","love","excited","proud","sleepy","shy"].includes(mood) ? ".4" : ".95"} />

              <Eye cx={158} mood={mood} side="l" glowId={`glow${uid}`} />
              <Eye cx={242} mood={mood} side="r" glowId={`glow${uid}`} />

              {/* mouth */}
              <path className="mouth" d={MOUTH[mood]} stroke="#fff" strokeWidth="8" fill={openMouth ? "#fff" : "none"} strokeLinecap="round" strokeLinejoin="round" filter={`url(#glow${uid})`} />
              {(mood === "laugh" || mood === "excited") && <ellipse cx="200" cy="240" rx="17" ry="8" fill="#111" opacity=".82" />}
              {mood === "proud" && <path d="M182 234 Q200 242 218 232" stroke="#111" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".55" />}

              {/* mood accessories */}
              {mood === "thinking" && <g className="think-dots" fill="#111"><circle cx="320" cy="68" r="5" /><circle cx="339" cy="55" r="7" /><circle cx="362" cy="40" r="10" /></g>}
              {mood === "sleepy" && <text className="float-sym" x="318" y="66" fontSize="32" fontWeight="900" fill="#6b7280">z z</text>}
              {mood === "angry" && <g className="steam" stroke="#6b7280" strokeWidth="6" fill="none" strokeLinecap="round"><path d="M112 66 q-8 -14 2 -24" /><path d="M288 66 q8 -14 -2 -24" /></g>}
              {mood === "laugh" && <text className="float-sym" x="314" y="64" fontSize="27" fontWeight="900" fill="#6b7280">ha!</text>}
              {mood === "surprised" && <text className="float-sym" x="326" y="68" fontSize="42" fontWeight="900" fill="#111">?!</text>}
              {mood === "confused" && <g><text className="float-sym" x="330" y="66" fontSize="40" fontWeight="900" fill="#111">?</text><path d="M96 150 q10 16 0 24 q-10 -8 0 -24" fill="#9db4cc" opacity=".9" /></g>}
              {mood === "love" && <g fill="#e8a7b8"><path className="float-sym" d={heartPath(326, 58, 15)} /><path className="float-sym d2" d={heartPath(84, 76, 11)} /></g>}
              {(mood === "excited" || mood === "proud") && <g fill="#8a8f98"><path className="float-sym" d={starPath(328, 56, 16)} /><path className="float-sym d2" d={starPath(76, 70, 12)} /></g>}
              {mood === "dizzy" && <g fill="none" stroke="#6b7280" strokeWidth="5"><circle className="orbit" cx="200" cy="42" r="4" fill="#6b7280" /><circle className="orbit d2" cx="238" cy="50" r="3" fill="#6b7280" /></g>}
            </g>

            {/* chest core light */}
            <g className="core-light">
              <rect x="188" y="296" width="24" height="9" rx="4.5" fill="#111" opacity=".75" />
              <circle cx="200" cy="300.5" r="2.6" fill="#fff" filter={`url(#glow${uid})`} />
            </g>
          </g>
        </svg>
      </div>
      <div className="mood-label">{MOOD_LABEL[mood]}</div>
    </div>
  );
}
