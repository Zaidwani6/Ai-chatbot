"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Robot, { type Mood } from "./Robot";

/* ============ Relationship Evolution (localStorage, per named person) ============ */
export type Profile = {
  name: string; xp: number; visits: number; messages: number;
  lastVisit: number; lastMood: string; topics: string[]; unlocked: string[];
};
const KEY = "cutebot-profiles-v1";
const ACTIVE = "cutebot-active-profile";
export const LEVELS = [
  { xp: 0, title: "Naya Dost", unlock: "Pehchan shuru" },
  { xp: 50, title: "Pehchan Wala", unlock: "Wink + shy reactions unlock" },
  { xp: 140, title: "Pakka Dost", unlock: "Love hearts + dance unlock" },
  { xp: 280, title: "Family Circle", unlock: "Proud + excited celebrations unlock" },
  { xp: 500, title: "Legend", unlock: "Dizzy + secret smirk unlock" },
];
export function levelInfo(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (xp >= l.xp) idx = i; });
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const pct = next ? Math.min(100, ((xp - cur.xp) / (next.xp - cur.xp)) * 100) : 100;
  return { level: idx + 1, title: cur.title, next, pct, unlocked: LEVELS.slice(0, idx + 1).map(l => l.unlock) };
}
export function loadProfiles(): Record<string, Profile> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
export function saveProfile(p: Profile) {
  try {
    const all = loadProfiles();
    all[p.name.toLowerCase()] = p;
    localStorage.setItem(KEY, JSON.stringify(all));
    localStorage.setItem(ACTIVE, p.name.toLowerCase());
  } catch { /* private mode */ }
}
export function loadActiveProfile(): Profile | null {
  try {
    const name = localStorage.getItem(ACTIVE);
    if (!name) return null;
    return loadProfiles()[name] ?? null;
  } catch { return null; }
}
const KNOWN = ["Mudasir","Tabish","Waseem","Siraj","Mahbeer","Ahsan","Aman","Jassim","Tawkeer","Haseeb","Zuhaib","Shariq","Yawer","Muneeb","Faiq","Irtiza"];
export function detectName(text: string): string | null {
  const known = KNOWN.find(n => new RegExp(`\\b${n}\\b`, "i").test(text));
  if (known) return known;
  const m = text.match(/(?:mera naam|my name is|i am|main)\s+([A-Za-z]{3,16})(?:\s+hoon|\s+hu|\b)/i);
  if (m && !/^(cute|bot|theek|acha|good|fine|busy|sad|happy)$/i.test(m[1])) {
    return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  }
  return null;
}
export function detectTopics(text: string): string[] {
  const t = text.toLowerCase();
  const map: [RegExp, string][] = [
    [/ec2/, "EC2"], [/s3|bucket/, "S3"], [/iam/, "IAM"], [/lambda/, "Lambda"],
    [/linux|ubuntu|bash/, "Linux"], [/docker/, "Docker"], [/kubernetes|k8s/, "Kubernetes"],
    [/ci\/cd|pipeline|jenkins/, "CI/CD"], [/vpc|subnet/, "VPC"], [/job|career|resume|interview/, "Career"],
    [/deploy|vercel|render/, "Deployment"], [/aws|cloud/, "AWS Cloud"],
  ];
  return map.filter(([re]) => re.test(t)).map(([, v]) => v);
}
export function lastSeenLabel(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return "aaj pehle";
  if (days === 1) return "kal";
  return `${days} din pehle`;
}

export function RelationshipMeter({ profile, compact }: { profile: Profile; compact?: boolean }) {
  const info = levelInfo(profile.xp);
  return (
    <div className={`rel-meter ${compact ? "compact" : ""}`} aria-label={`Relationship level ${info.level} ${info.title}`}>
      <div className="rel-ring" style={{ background: `conic-gradient(#111 ${info.pct}%, #d4d4d8 ${info.pct}%)` }}>
        <span>{info.level}</span>
      </div>
      <div className="rel-main">
        <div className="rel-title">{profile.name} · {info.title} <span className="rel-xp">{profile.xp} XP</span></div>
        <div className="rel-bar"><div style={{ width: `${info.pct}%` }} /></div>
        {!compact && (
          <div className="rel-sub">
            {profile.visits} visits · {profile.messages} baatein
            {profile.topics.length > 0 && <> · {profile.topics.slice(0, 3).join(" · ")}</>}
            {info.next && <> · next: {info.next.title} ({info.next.xp - profile.xp} XP)</>}
          </div>
        )}
      </div>
      {!compact && <div className="rel-badges">{info.unlocked.map(u => <span key={u} title={u}>★</span>)}</div>}
    </div>
  );
}

export function LevelUpCelebration({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const info = levelInfo(profile.xp);
  useEffect(() => {
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [onDone]);
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.7,
    dur: 2.2 + Math.random() * 1.6, size: 6 + Math.random() * 8,
    hue: [0, 45, 210, 330][i % 4], rot: Math.random() * 360,
  })), []);
  return (
    <div className="levelup-overlay" role="dialog" aria-label="Level up">
      {pieces.map((p, i) => (
        <span key={i} className="confetti" style={{
          left: `${p.left}%`, width: p.size, height: p.size * 0.55,
          background: `hsl(${p.hue} 85% 62%)`, animationDelay: `${p.delay}s`,
          animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)`,
        }} />
      ))}
      <div className="levelup-card">
        <div className="levelup-star">★</div>
        <h2>Level {info.level} — {info.title}!</h2>
        <p>{profile.name}, CuteBot ke saath rishta aur pakka ho gaya.</p>
        <p className="levelup-unlock">Unlock: {LEVELS[info.level - 1].unlock}</p>
        <button onClick={onDone}>Zabardast!</button>
      </div>
    </div>
  );
}

/* ============ DevOps War Room: incident simulator game ============ */
type Choice = { text: string; points: number; result: string; mood: Mood };
type Stage = { brief: string; choices: Choice[] };
type Incident = { title: string; icon: string; intro: string; stages: Stage[]; lesson: string };
const INCIDENTS: Incident[] = [
  {
    title: "EC2 Down — Production Band!", icon: "🔥",
    intro: "Raat 2 baje pager baja: website down, EC2 instance respond nahi kar raha. Users gussa hain. Tum on-call ho.",
    lesson: "Pehle check karo instance status + CloudWatch, phir security group/logs — reboot aakhri option, data aur evidence pehle.",
    stages: [
      { brief: "Pehla step kya hoga?", choices: [
        { text: "Instance status checks + CloudWatch metrics dekho", points: 30, result: "Status check fail hai, CPU 100% pe atka hai. Sahi disha!", mood: "proud" },
        { text: "Seedha instance terminate karke naya banao", points: 5, result: "Data gaya, evidence gaya. Boss khush nahi hoga.", mood: "angry" },
        { text: "So jao, subah dekh lenge", points: 0, result: "Users ne Twitter pe trend kar diya. Lafda badh gaya!", mood: "dizzy" },
      ]},
      { brief: "CPU 100% hai, ek process kha raha hai. Ab?", choices: [
        { text: "SSH karke top/htop se process pehchano, logs dekho", points: 30, result: "Ek infinite loop wala cron job mila. Pakda gaya!", mood: "excited" },
        { text: "Instance type bada kar do bina dekhe", points: 12, result: "Bill badha, loop phir bhi chal raha hai.", mood: "confused" },
        { text: "Security group me sab ports khol do", points: 0, result: "Ab hackers bhi party me aa gaye. Security incident!", mood: "surprised" },
      ]},
      { brief: "Process kill kar diya, site up hai. Aakhri step?", choices: [
        { text: "Root cause fix + alarm lagao taaki dobara na ho", points: 40, result: "Cron fix, CPU alarm set. Asli DevOps yahi hai!", mood: "love" },
        { text: "Chup chaap band karo, kisi ko mat batao", points: 8, result: "Kal phir hoga, aur is baar boss puchega.", mood: "smirk" },
        { text: "Team ko blame karo", points: 2, result: "Blame game se uptime nahi badhta, bhidu.", mood: "angry" },
      ]},
    ],
  },
  {
    title: "S3 Bucket Public Ho Gaya!", icon: "🪣",
    intro: "Security scan bola: tumhara S3 bucket public hai, customer files internet pe khuli hain. Clock ticking hai.",
    lesson: "S3 Block Public Access hamesha ON, bucket policy least-privilege, aur exposure ho toh pehle band karo, phir audit.",
    stages: [
      { brief: "Sabse pehle kya karoge?", choices: [
        { text: "Block Public Access ON karke bucket band karo", points: 35, result: "Darwaza band! Ab nuksan nahi badhega.", mood: "proud" },
        { text: "Pehle chai piyo, phir socho", points: 0, result: "Chai thandi, data garam — koi download kar raha hai!", mood: "angry" },
        { text: "Bucket delete kar do", points: 10, result: "Data bhi gaya, saboot bhi. Zyada jaldi kar di.", mood: "confused" },
      ]},
      { brief: "Bucket band hai. Ab kya check karoge?", choices: [
        { text: "Access logs: kisne, kya download kiya", points: 30, result: "Logs saaf hain, koi download nahi hua. Bach gaye!", mood: "happy" },
        { text: "Kuch nahi, band ho gaya kaafi hai", points: 8, result: "Agar data gaya hota toh pata hi nahi chalta.", mood: "smirk" },
        { text: "Password sabko WhatsApp kar do", points: 0, result: "Ye toh khud security incident bana diya!", mood: "dizzy" },
      ]},
      { brief: "Dobara na ho, iske liye?", choices: [
        { text: "IAM policy least-privilege + alert on public bucket", points: 35, result: "Guardrails lag gaye. CuteBot impressed hai!", mood: "love" },
        { text: "Bucket ka naam mushkil rakh do", points: 5, result: "Naam chhupana security nahi hoti, nalayak.", mood: "smirk" },
        { text: "Har hafte manually check karo", points: 14, result: "Kaam karega, par automation behtar hai.", mood: "thinking" },
      ]},
    ],
  },
  {
    title: "CI/CD Pipeline Lal Ho Gayi!", icon: "🚨",
    intro: "Deploy se 10 minute pehle pipeline fail. Client demo hai, manager sar pe khada hai. Kya karoge?",
    lesson: "Pipeline fail ho toh logs padho, chhota fix karo, tests skip karna demo jeet sakta hai par production haar sakta hai.",
    stages: [
      { brief: "Pehla step?", choices: [
        { text: "Pipeline logs padho, exact error dhundho", points: 30, result: "Ek env variable missing hai. Mil gaya culprit!", mood: "excited" },
        { text: "Tests skip karke force deploy karo", points: 6, result: "Demo chal gaya... par production me bug gaya.", mood: "surprised" },
        { text: "Poori pipeline dobara banao", points: 4, result: "Demo khatam, pipeline abhi ban rahi hai.", mood: "dizzy" },
      ]},
      { brief: "Env variable staging me hai, production me nahi. Ab?", choices: [
        { text: "Secret manager se sahi value set karo, rerun", points: 35, result: "Pipeline hari ho gayi! Demo ready.", mood: "proud" },
        { text: "Code me hardcode kar do", points: 0, result: "Secret GitHub pe chala gaya. Naya incident!", mood: "angry" },
        { text: "Manager ko bolo demo cancel", points: 5, result: "Client gaya, naukri khatre me.", mood: "sad" },
      ]},
      { brief: "Deploy ho gaya. Aage ke liye?", choices: [
        { text: "Env check pipeline ke pehle step me lagao", points: 35, result: "Fail-fast guardrail ready. Pro move!", mood: "love" },
        { text: "Bhool jao, ho gaya na", points: 6, result: "Agli baar phir demo se pehle lafda hoga.", mood: "smirk" },
        { text: "Har deploy se pehle dua karo", points: 10, result: "Dua achhi hai, automation aur achha hai.", mood: "wink" },
      ]},
    ],
  },
  {
    title: "RDS CPU 100% — Database Ruk Gayi!", icon: "🐢",
    intro: "App slow, database CPU full. Queries atak rahi hain, users refresh pe refresh kar rahe hain.",
    lesson: "Slow query log + index check pehle, connection pool aur caching baad me — instance bada karna aakhri ilaaj hai.",
    stages: [
      { brief: "Pehle kya dekhoge?", choices: [
        { text: "Slow query log / Performance Insights", points: 32, result: "Ek query bina index ke poori table scan kar rahi hai!", mood: "excited" },
        { text: "Database restart kar do", points: 8, result: "2 minute theek, phir wahi haal.", mood: "confused" },
        { text: "Sab users ko logout kar do", points: 0, result: "Users gaye, problem wahi hai.", mood: "angry" },
      ]},
      { brief: "Query pe index nahi hai. Fix?", choices: [
        { text: "Sahi column pe index banao, query test karo", points: 38, result: "Query 8 second se 40ms! Jaadu ho gaya.", mood: "love" },
        { text: "Table hi delete kar do", points: 0, result: "Data gaya toh company gayi, bhidu.", mood: "dizzy" },
        { text: "Instance 4x bada kar do", points: 14, result: "Chal gaya, par bill dekh ke boss behosh.", mood: "surprised" },
      ]},
      { brief: "Site fast hai. Permanent ilaaj?", choices: [
        { text: "Query review + CPU alarm + connection pooling", points: 30, result: "System mazboot ho gaya. War Room jeet gaye!", mood: "proud" },
        { text: "Kuch nahi, ab theek hai", points: 6, result: "Agli sale pe phir rukegi.", mood: "smirk" },
        { text: "Har query pe cache lagao bina soche", points: 12, result: "Purana data dikhne laga. Aadha fix.", mood: "thinking" },
      ]},
    ],
  },
];

export function WarRoom({ onClose, onMood, onFinish }: {
  onClose: () => void; onMood: (m: Mood) => void; onFinish: (score: number) => void;
}) {
  const [incident] = useState(() => INCIDENTS[Math.floor(Math.random() * INCIDENTS.length)]);
  const [stage, setStage] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<Choice | null>(null);
  const [time, setTime] = useState(45);
  const [done, setDone] = useState(false);
  const finishedRef = useRef(false);

  useEffect(() => { onMood("surprised"); }, [onMood]);
  useEffect(() => {
    if (done || picked) return;
    if (time <= 0) {
      const timeoutChoice: Choice = { text: "(time khatam)", points: 0, result: "Time khatam! Incident me sochna padta hai, par jaldi bhi.", mood: "dizzy" };
      setPicked(timeoutChoice); onMood("dizzy");
      return;
    }
    const t = setTimeout(() => setTime(time - 1), 1000);
    return () => clearTimeout(t);
  }, [time, done, picked, onMood]);

  function pick(c: Choice) {
    if (picked) return;
    const timeBonus = Math.round(time / 5);
    setScore(s => s + c.points + (c.points > 0 ? timeBonus : 0));
    setPicked(c);
    onMood(c.mood);
  }
  function next() {
    if (stage + 1 >= incident.stages.length) {
      setDone(true);
      onMood(score >= 80 ? "love" : score >= 50 ? "proud" : "smirk");
      if (!finishedRef.current) { finishedRef.current = true; onFinish(score); }
    } else {
      setStage(stage + 1); setPicked(null); setTime(45); onMood("thinking");
    }
  }
  const grade = score >= 105 ? "S — Incident Commander!" : score >= 85 ? "A — Pakka DevOps" : score >= 60 ? "B — Kaam chalau, seekh raha hai" : score >= 35 ? "C — Lafda sambhala, mushkil se" : "D — CuteBot ko taras aa gaya";

  return (
    <div className="warroom-overlay" role="dialog" aria-label="DevOps War Room">
      <button className="voice-exit" onClick={onClose} aria-label="Exit War Room">✕ Band karo</button>
      <div className="warroom-head">
        <span className="warroom-icon">{incident.icon}</span>
        <div>
          <h2>DevOps War Room</h2>
          <p>{incident.title}</p>
        </div>
        <div className="warroom-score">{score}<small>score</small></div>
      </div>
      <div className="warroom-bot"><Robot mood={picked ? picked.mood : done ? "proud" : "thinking"} compact /></div>
      {!done ? (
        <>
          <p className="warroom-intro">{stage === 0 && !picked ? incident.intro : incident.stages[stage].brief}</p>
          <div className="warroom-meta">
            <span>Stage {stage + 1}/{incident.stages.length}</span>
            <span className={time <= 10 ? "warroom-time low" : "warroom-time"}>⏱ {time}s</span>
          </div>
          <div className="warroom-progress"><div style={{ width: `${((stage + (picked ? 1 : 0)) / incident.stages.length) * 100}%` }} /></div>
          {picked ? (
            <div className="warroom-result">
              <p>{picked.result}</p>
              <p className="warroom-points">+{picked.points} points{picked.points > 0 ? " + time bonus" : ""}</p>
              <button className="warroom-next" onClick={next}>{stage + 1 >= incident.stages.length ? "Debrief dekho" : "Agla stage →"}</button>
            </div>
          ) : (
            <div className="warroom-choices">
              {incident.stages[stage].choices.map((c, i) => (
                <button key={i} onClick={() => pick(c)}>{String.fromCharCode(65 + i)}. {c.text}</button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="warroom-result">
          <h3>{grade}</h3>
          <p>Final score: <strong>{score}</strong></p>
          <p className="warroom-lesson">📚 Debrief: {incident.lesson}</p>
          <button className="warroom-next" onClick={onClose}>Chat me wapas</button>
        </div>
      )}
    </div>
  );
}
