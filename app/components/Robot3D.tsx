"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import Robot, { MOOD_LABEL, type Mood } from "./Robot";

type Props = {
  mood: Mood;
  compact?: boolean;
  pulse?: number;
  voiceLevelRef?: MutableRefObject<number>;
  onReaction?: (mood: Mood) => void;
};

/* Chibi reference design: huge glowing eyes whose COLOUR + SHAPE carry the
   expression (pink round = cute/happy, cyan slanted = angry/roast...).
   Performance: eyes/mouth are plain meshes (no canvas face redraw, no
   shadowBlur), standard materials (no clearcoat), no shadow maps, no PMREM,
   ~70 particles, DPR capped at 1.5 with adaptive step-down. */
type EyeShape = "round" | "arc" | "heart" | "star" | "angry" | "half" | "x";
type Face = {
  color: string; eye: EyeShape; eyeScale: number; eyeSquash: number;
  browAngle: number; browY: number; mouth: "smile" | "open" | "flat" | "frown" | "smirk" | "o";
  blush: number; tilt: number;
};
const FACE: Record<Mood, Face> = {
  idle:      { color:"#ff8fb3", eye:"round", eyeScale:1,    eyeSquash:1.12, browAngle:.08,  browY:0,    mouth:"smile", blush:.35, tilt:0 },
  listening: { color:"#38e1ff", eye:"round", eyeScale:1.1,  eyeSquash:1.15, browAngle:.15,  browY:.07,  mouth:"o",     blush:.3,  tilt:.07 },
  thinking:  { color:"#b79cff", eye:"half",  eyeScale:.95,  eyeSquash:.8,   browAngle:-.3,  browY:.02,  mouth:"flat",  blush:.18, tilt:-.1 },
  talking:   { color:"#5ff2c4", eye:"round", eyeScale:1.02, eyeSquash:1.1,  browAngle:.12,  browY:.04,  mouth:"open",  blush:.3,  tilt:0 },
  happy:     { color:"#ff7aa8", eye:"arc",   eyeScale:1.05, eyeSquash:1,    browAngle:.2,   browY:.09,  mouth:"open",  blush:.55, tilt:.04 },
  angry:     { color:"#22e6ee", eye:"angry", eyeScale:1.12, eyeSquash:.95,  browAngle:-.65, browY:-.05, mouth:"frown", blush:.05, tilt:0 },
  laugh:     { color:"#ffb3c9", eye:"arc",   eyeScale:1.15, eyeSquash:1,    browAngle:.25,  browY:.12,  mouth:"open",  blush:.65, tilt:-.05 },
  sad:       { color:"#6db9ff", eye:"half",  eyeScale:.92,  eyeSquash:.85,  browAngle:.5,   browY:-.02, mouth:"frown", blush:.12, tilt:.08 },
  sleepy:    { color:"#93a5ff", eye:"arc",   eyeScale:.95,  eyeSquash:.55,  browAngle:.05,  browY:-.06, mouth:"o",     blush:.3,  tilt:.12 },
  surprised: { color:"#ff6ee7", eye:"round", eyeScale:1.3,  eyeSquash:1.25, browAngle:.3,   browY:.16,  mouth:"o",     blush:.4,  tilt:0 },
  wink:      { color:"#ff8fb3", eye:"round", eyeScale:1,    eyeSquash:1.1,  browAngle:.3,   browY:.06,  mouth:"smirk", blush:.5,  tilt:-.09 },
  love:      { color:"#ff5f9e", eye:"heart", eyeScale:1.18, eyeSquash:1,    browAngle:.22,  browY:.1,   mouth:"smile", blush:.85, tilt:.05 },
  confused:  { color:"#ffb84d", eye:"round", eyeScale:1,    eyeSquash:1.05, browAngle:-.45, browY:.05,  mouth:"flat",  blush:.2,  tilt:.14 },
  smirk:     { color:"#22e6ee", eye:"half",  eyeScale:1.05, eyeSquash:.72,  browAngle:-.35, browY:.03,  mouth:"smirk", blush:.25, tilt:-.08 },
  excited:   { color:"#ffd166", eye:"star",  eyeScale:1.2,  eyeSquash:1,    browAngle:.28,  browY:.14,  mouth:"open",  blush:.6,  tilt:0 },
  proud:     { color:"#ffc94d", eye:"arc",   eyeScale:1,    eyeSquash:.8,   browAngle:.18,  browY:.08,  mouth:"smirk", blush:.4,  tilt:-.04 },
  shy:       { color:"#ffa4c0", eye:"arc",   eyeScale:.95,  eyeSquash:.7,   browAngle:.35,  browY:-.02, mouth:"smile", blush:1,   tilt:.1 },
  dizzy:     { color:"#c39bff", eye:"x",     eyeScale:1.05, eyeSquash:1,    browAngle:-.2,  browY:.04,  mouth:"flat",  blush:.3,  tilt:.16 },
};
const REACTIONS: Mood[] = ["happy", "laugh", "surprised", "wink", "love", "excited", "shy", "dizzy"];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function Robot3D({ mood, compact, pulse = 0, voiceLevelRef, onReaction }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const propsRef = useRef({ mood, pulse, onReaction, compact });
  propsRef.current = { mood, pulse, onReaction, compact };

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        const THREE = await import("three");
        const stage = stageRef.current;
        const canvas = canvasRef.current;
        if (!stage || !canvas || disposed) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: (window.devicePixelRatio || 1) < 1.5, powerPreference: "high-performance", stencil: false, depth: true });
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 40);
        camera.position.set(0, 0.05, 8.4);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2438, 1.5));
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(3, 5, 6);
        scene.add(key);
        const faceLight = new THREE.PointLight(0xff8fb3, 5, 7, 1.8);
        faceLight.position.set(0, 0.6, 3.2);
        scene.add(faceLight);

        const world = new THREE.Group();
        const bot = new THREE.Group();
        world.add(bot);
        scene.add(world);

        const shell = new THREE.MeshStandardMaterial({ color: 0xf7f4f2, roughness: 0.24, metalness: 0.02 });
        const shellShade = new THREE.MeshStandardMaterial({ color: 0xe6e0e4, roughness: 0.34, metalness: 0.02 });
        const glass = new THREE.MeshStandardMaterial({ color: 0x0a0d16, roughness: 0.12, metalness: 0.35 });
        const accent = new THREE.MeshStandardMaterial({ color: 0xff8fb3, roughness: 0.3, metalness: 0.05, emissive: 0xff8fb3, emissiveIntensity: 0.35 });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff8fb3 });
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xff8fb3, transparent: true, opacity: 0.13, depthWrite: false });
        const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fb3, transparent: true, opacity: 0.35, depthWrite: false });

        const sphere = (r: number, mat: any, sx = 1, sy = 1, sz = 1) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat);
          m.scale.set(sx, sy, sz);
          return m;
        };

        /* ---- Body (round, separate from head, like reference) ---- */
        const bodyG = new THREE.Group();
        bodyG.position.y = -1.02;
        bot.add(bodyG);
        bodyG.add(sphere(0.88, shell, 1.04, 0.94, 0.9));
        // Chest stripe (mood colour) + core dot.
        const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 6, 18), accent);
        stripe.position.set(0, 0.2, 0.74);
        stripe.scale.z = 0.42;
        bodyG.add(stripe);
        // Small arms.
        const makeArm = (side: number) => {
          const g = new THREE.Group();
          g.position.set(side * 0.84, 0.34, 0.02);
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.4, 6, 18), shell);
          arm.position.set(side * 0.24, -0.34, 0);
          arm.rotation.z = side * 0.45;
          g.add(arm);
          g.rotation.z = side * 0.12;
          bodyG.add(g);
          return g;
        };
        const armL = makeArm(-1), armR = makeArm(1);
        // Feet.
        for (const side of [-1, 1]) {
          const foot = sphere(0.3, shellShade, 1.15, 0.42, 1.3);
          foot.position.set(side * 0.42, -0.84, 0.18);
          bodyG.add(foot);
        }
        // Fake soft shadow (no shadow maps).
        const shadow = new THREE.Mesh(
          new THREE.CircleGeometry(1.15, 32),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = -2.06;
        shadow.scale.set(1.25, 0.55, 1);
        world.add(shadow);

        /* ---- Head (big, round) ---- */
        const headG = new THREE.Group();
        headG.position.y = 0.72;
        bot.add(headG);
        headG.add(sphere(1.18, shell, 1.13, 0.99, 0.97));
        // Head cap (mood colour) + ear pods.
        const cap = sphere(0.52, accent, 1.25, 0.42, 1.1);
        cap.position.set(0, 1.1, 0.02);
        headG.add(cap);
        for (const side of [-1, 1]) {
          const ear = sphere(0.24, shellShade, 0.45, 1, 0.85);
          ear.position.set(side * 1.33, -0.05, 0);
          headG.add(ear);
          const inner = sphere(0.13, accent, 0.35, 1, 0.8);
          inner.position.set(side * 1.42, -0.05, 0.02);
          headG.add(inner);
        }
        // Black glossy face plate.
        const facePlate = sphere(1.05, glass, 1.05, 0.85, 0.62);
        facePlate.position.set(0, -0.04, 0.58);
        headG.add(facePlate);
        // Glass reflection streak.
        const streak = new THREE.Mesh(
          new THREE.CircleGeometry(0.34, 24),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false })
        );
        streak.scale.set(1.9, 0.42, 1);
        streak.rotation.z = -0.5;
        streak.position.set(-0.42, 0.48, 1.2);
        headG.add(streak);

        /* ---- Eyes: huge glowing shapes, toggled per expression ---- */
        const heartShape = () => {
          const s = new THREE.Shape();
          s.moveTo(0, -0.3);
          s.bezierCurveTo(-0.48, 0.02, -0.3, 0.38, 0, 0.16);
          s.bezierCurveTo(0.3, 0.38, 0.48, 0.02, 0, -0.3);
          return new THREE.ShapeGeometry(s, 20);
        };
        const starShape = () => {
          const s = new THREE.Shape();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? 0.36 : 0.17;
            const a = (Math.PI / 5) * i - Math.PI / 2;
            const x = r * Math.cos(a), y = r * Math.sin(a);
            if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
          }
          s.closePath();
          return new THREE.ShapeGeometry(s);
        };
        const angryShape = (side: number) => {
          const s = new THREE.Shape();
          s.moveTo(-0.34 * side, 0.2);
          s.lineTo(0.36 * side, -0.08);
          s.lineTo(0.3 * side, -0.3);
          s.lineTo(-0.3 * side, -0.18);
          s.closePath();
          return new THREE.ShapeGeometry(s);
        };
        type EyeRig = { group: any; parts: Record<string, any>; brow: any };
        const makeEye = (side: number): EyeRig => {
          const group = new THREE.Group();
          group.position.set(side * 0.5, 0.1, 1.17);
          group.rotation.y = side * 0.2;
          const parts: Record<string, any> = {};
          const halo = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), haloMat);
          halo.position.z = -0.02;
          group.add(halo);
          const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), eyeMat);
          group.add(disc); parts.round = disc;
          const hi = new THREE.Mesh(new THREE.CircleGeometry(0.085, 18), whiteMat);
          hi.position.set(0.11, 0.14, 0.012);
          group.add(hi); parts.highlight = hi;
          const arc = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.085, 10, 28, Math.PI), eyeMat);
          arc.rotation.z = 0; // upper half = happy closed eye
          group.add(arc); parts.arc = arc;
          const heart = new THREE.Mesh(heartShape(), eyeMat);
          group.add(heart); parts.heart = heart;
          const star = new THREE.Mesh(starShape(), eyeMat);
          group.add(star); parts.star = star;
          const angry = new THREE.Mesh(angryShape(side), eyeMat);
          group.add(angry); parts.angry = angry;
          const half = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), eyeMat);
          group.add(half); parts.half = half;
          const lid = new THREE.Mesh(new THREE.CircleGeometry(0.31, 24), glass);
          lid.scale.y = 0.62;
          lid.position.set(0, 0.17, 0.014);
          group.add(lid); parts.lid = lid;
          const xg = new THREE.Group();
          for (const r of [0.7, -0.7]) {
            const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 10), eyeMat);
            bar.rotation.z = r;
            xg.add(bar);
          }
          group.add(xg); parts.x = xg;
          headG.add(group);
          const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 10), eyeMat);
          brow.position.set(side * 0.5, 0.62, 1.13);
          brow.rotation.z = Math.PI / 2;
          brow.rotation.y = side * 0.2;
          headG.add(brow);
          return { group, parts, brow };
        };
        const eyeL = makeEye(-1), eyeR = makeEye(1);

        // Blush + mouth.
        const blushes: any[] = [];
        for (const side of [-1, 1]) {
          const b = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), blushMat);
          b.scale.set(1.35, 0.7, 1);
          b.position.set(side * 0.78, -0.34, 1.0);
          b.rotation.y = side * 0.42;
          headG.add(b);
          blushes.push(b);
        }
        const mouthG = new THREE.Group();
        mouthG.position.set(0, -0.42, 1.2);
        headG.add(mouthG);
        const mouthArc = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 24, Math.PI), whiteMat);
        mouthArc.rotation.z = Math.PI; // lower half = smile
        mouthG.add(mouthArc);
        const mouthOpen = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), whiteMat);
        mouthOpen.scale.set(1.25, 1, 1);
        mouthG.add(mouthOpen);
        const mouthFlat = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 10), whiteMat);
        mouthFlat.rotation.z = Math.PI / 2;
        mouthG.add(mouthFlat);

        /* ---- Sparse subtle bokeh particles (no rings/orbits) ---- */
        const makePoints = (count: number, size: number, opacity: number) => {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
          geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
          return new THREE.Points(geo, new THREE.PointsMaterial({
            size, vertexColors: true, transparent: true, opacity,
            blending: THREE.AdditiveBlending, depthWrite: false,
          }));
        };
        const bokeh = makePoints(46, 0.06, 0.34);
        {
          const p = bokeh.geometry.attributes.position;
          const c = bokeh.geometry.attributes.color;
          const col = new THREE.Color();
          for (let i = 0; i < 46; i++) {
            p.setXYZ(i, (Math.random() - 0.5) * 6.4, (Math.random() - 0.5) * 4.6, -1.6 - Math.random() * 1.6);
            col.set(Math.random() < 0.5 ? "#ff8fb3" : "#38e1ff").multiplyScalar(0.35 + Math.random() * 0.65);
            c.setXYZ(i, col.r, col.g, col.b);
          }
        }
        scene.add(bokeh);
        const glowCanvas = document.createElement("canvas");
        glowCanvas.width = glowCanvas.height = 128;
        const gctx = glowCanvas.getContext("2d")!;
        const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 64);
        grad.addColorStop(0, "rgba(255,255,255,.8)");
        grad.addColorStop(1, "rgba(255,255,255,0)");
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 128, 128);
        const glowTex = new THREE.CanvasTexture(glowCanvas);
        const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff8fb3, transparent: true, opacity: 0.4, depthWrite: false });
        const glow = new THREE.Sprite(glowMat);
        glow.scale.set(5.2, 5.2, 1);
        glow.position.z = -1.5;
        world.add(glow);

        const BURST = 50;
        const burst = makePoints(BURST, 0.07, 0.95);
        const burstVel = new Float32Array(BURST * 3);
        const burstLife = new Float32Array(BURST);
        burst.visible = false;
        world.add(burst);
        const fireBurst = (y: number, power: number, colorHex: string) => {
          const p = burst.geometry.attributes.position;
          const c = burst.geometry.attributes.color;
          const col = new THREE.Color(colorHex);
          for (let i = 0; i < BURST; i++) {
            p.setXYZ(i, (Math.random() - 0.5) * 0.6, y, 0.9);
            const a = Math.random() * Math.PI * 2;
            const sp = (0.8 + Math.random() * 1.8) * power;
            burstVel[i * 3] = Math.cos(a) * sp;
            burstVel[i * 3 + 1] = Math.abs(Math.sin(a)) * sp + 0.8;
            burstVel[i * 3 + 2] = (Math.random() - 0.5) * sp;
            burstLife[i] = 0.6 + Math.random() * 0.7;
            c.setXYZ(i, col.r, col.g, col.b);
          }
          p.needsUpdate = true; c.needsUpdate = true;
          burst.visible = true;
        };

        /* ---- Interaction ---- */
        const S = {
          gaze: { x: 0, y: 0 }, gazeT: { x: 0, y: 0 },
          drag: { x: 0, y: 0 }, dragVelY: 0, dragging: false,
          downAt: 0, downX: 0, downY: 0, moved: 0, lastTap: 0,
          squash: 0, squashVel: 0, pop: 0, popVel: 0,
          danceStart: -10, override: null as Mood | null, overrideUntil: 0,
          lastMood: propsRef.current.mood as Mood, lastPulse: propsRef.current.pulse,
          blinkAt: 2, visible: true, audio: null as AudioContext | null,
          tilt: { x: 0, y: 0 }, tiltAsked: false,
        };
        const color = new THREE.Color(FACE[propsRef.current.mood].color);
        const colorT = new THREE.Color(FACE[propsRef.current.mood].color);
        const cur = { eyeScale: 1, eyeSquash: 1.12, browAngle: .08, browY: 0, blush: .35, tilt: 0 };
        let shownEye: EyeShape | "" = "";
        let shownMouth = "";

        const applyFace = (f: Face, moodNow: Mood) => {
          if (f.eye === shownEye && f.mouth === shownMouth) return;
          shownEye = f.eye; shownMouth = f.mouth;
          for (const [rig, side] of [[eyeL, -1], [eyeR, 1]] as const) {
            const winkEye = moodNow === "wink" && side === 1;
            const shape = winkEye ? "arc" : f.eye;
            rig.parts.round.visible = shape === "round";
            rig.parts.highlight.visible = shape === "round";
            rig.parts.arc.visible = shape === "arc";
            rig.parts.heart.visible = shape === "heart";
            rig.parts.star.visible = shape === "star";
            rig.parts.angry.visible = shape === "angry";
            rig.parts.half.visible = shape === "half";
            rig.parts.lid.visible = shape === "half";
            rig.parts.x.visible = shape === "x";
          }
          mouthArc.visible = f.mouth === "smile" || f.mouth === "frown" || f.mouth === "smirk";
          mouthArc.rotation.z = f.mouth === "frown" ? 0 : Math.PI;
          mouthOpen.visible = f.mouth === "open" || f.mouth === "o";
          mouthFlat.visible = f.mouth === "flat";
        };
        applyFace(FACE[propsRef.current.mood], propsRef.current.mood);

        const blip = (freq: number) => {
          try {
            S.audio ??= new (window.AudioContext || (window as any).webkitAudioContext)();
            const ctx = S.audio;
            if (ctx.state === "suspended") void ctx.resume();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.6, ctx.currentTime + 0.13);
            gain.gain.setValueAtTime(0.0001, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
            osc.connect(gain).connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + 0.22);
          } catch { /* optional */ }
        };
        const poke = () => {
          const r = REACTIONS[Math.floor(Math.random() * REACTIONS.length)];
          S.override = r;
          S.overrideUntil = performance.now() / 1000 + 1.15;
          S.squashVel -= 7;
          S.popVel += 3;
          fireBurst(0.6, 0.85, FACE[r].color);
          blip(540 + Math.random() * 400);
          propsRef.current.onReaction?.(r);
        };
        const dance = (now: number) => {
          S.danceStart = now;
          S.override = "excited";
          S.overrideUntil = now + 1.7;
          fireBurst(0, 1.2, FACE.excited.color);
          blip(660); setTimeout(() => blip(880), 130); setTimeout(() => blip(990), 270);
          propsRef.current.onReaction?.("excited");
        };

        const onDown = (e: PointerEvent) => {
          S.dragging = true; S.moved = 0;
          S.downAt = performance.now(); S.downX = e.clientX; S.downY = e.clientY;
          stage.setPointerCapture?.(e.pointerId);
          if (!S.tiltAsked) {
            S.tiltAsked = true;
            const DOE = window.DeviceOrientationEvent as any;
            if (DOE && typeof DOE.requestPermission === "function") DOE.requestPermission().catch(() => {});
          }
        };
        const onMoveStage = (e: PointerEvent) => {
          if (!S.dragging) return;
          const dx = e.clientX - S.downX, dy = e.clientY - S.downY;
          S.moved = Math.max(S.moved, Math.hypot(dx, dy));
          S.drag.y = clamp(dx * 0.009, -1.1, 1.1);
          S.drag.x = clamp(dy * 0.006, -0.5, 0.5);
          S.dragVelY = dx * 0.0006;
        };
        const onUp = () => {
          if (!S.dragging) return;
          S.dragging = false;
          const now = performance.now() / 1000;
          if (performance.now() - S.downAt < 320 && S.moved < 14) {
            if (now - S.lastTap < 0.38) { S.lastTap = 0; dance(now); }
            else { S.lastTap = now; poke(); }
          }
        };
        const onGlobalMove = (e: PointerEvent) => {
          const r = stage.getBoundingClientRect();
          S.gazeT.x = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
          S.gazeT.y = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1);
        };
        const onTilt = (e: DeviceOrientationEvent) => {
          if (e.gamma == null || e.beta == null) return;
          S.tilt.x = clamp(e.gamma / 38, -1, 1);
          S.tilt.y = clamp((e.beta - 42) / 42, -1, 1);
        };
        stage.addEventListener("pointerdown", onDown);
        stage.addEventListener("pointermove", onMoveStage);
        stage.addEventListener("pointerup", onUp);
        stage.addEventListener("pointercancel", onUp);
        window.addEventListener("pointermove", onGlobalMove, { passive: true });
        window.addEventListener("deviceorientation", onTilt);

        /* ---- Sizing + adaptive quality ---- */
        let dprCap = propsRef.current.compact ? 1.1 : 1.3;
        const resize = () => {
          const w = stage.clientWidth || 300;
          const h = stage.clientHeight || 300;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(stage);
        const io = new IntersectionObserver((en) => { S.visible = en[0]?.isIntersecting ?? true; });
        io.observe(stage);

        /* ---- Loop ---- */
        let raf = 0;
        let last = performance.now();
        const start = last;
        let first = true;
        let frames = 0, fpsTime = 0, emaMs = 16, adapted = 0, frameNo = 0;
        const animate = () => {
          raf = requestAnimationFrame(animate);
          if (!S.visible || document.hidden) { last = performance.now(); return; }
          const nowMs = performance.now();
          frameNo++;
          // Idle/sleepy with no interaction: render at ~30fps, halve GPU work.
          const idleMood = propsRef.current.mood === "idle" || propsRef.current.mood === "sleepy";
          if (idleMood && !S.dragging && Math.abs(S.squash) < 0.02 && frameNo % 2 === 0 && first === false) return;
          const rawMs = nowMs - last;
          const dt = Math.min(rawMs / 1000, 0.05);
          last = nowMs;
          const t = (nowMs - start) / 1000;
          frames++; fpsTime += rawMs;
          if (rawMs > 0 && rawMs < 250) emaMs = emaMs * 0.95 + rawMs * 0.05;
          if (fpsTime >= 600) {
            stage.dataset.fps = String(Math.round((frames * 1000) / fpsTime)); stage.dataset.dpr = String(dprCap);
            frames = 0; fpsTime = 0;
            // Adaptive: slow device -> drop resolution, then particles.
            if (emaMs > 19 && adapted === 0) { adapted = 1; dprCap = 1; resize(); }
            else if (emaMs > 25 && adapted === 1) { adapted = 2; dprCap = 0.85; bokeh.visible = false; glow.visible = false; resize(); }
          }

          const nowSec = nowMs / 1000;
          const moodNow: Mood = S.override && nowSec < S.overrideUntil ? S.override : propsRef.current.mood;
          const f = FACE[moodNow];
          if (moodNow !== S.lastMood) {
            S.lastMood = moodNow;
            S.popVel += 2.2;
            colorT.set(f.color);
            applyFace(f, moodNow);
          }
          if (propsRef.current.pulse !== S.lastPulse) {
            S.lastPulse = propsRef.current.pulse;
            fireBurst(-1.8, 1.1, f.color);
            S.popVel += 1.6;
          }
          color.lerp(colorT, 1 - Math.exp(-dt * 7));
          eyeMat.color.copy(color);
          haloMat.color.copy(color);
          accent.color.copy(color);
          accent.emissive.copy(color);
          glowMat.color.copy(color);
          faceLight.color.copy(color);

          const k = 1 - Math.exp(-dt * 10);
          cur.eyeScale = lerp(cur.eyeScale, f.eyeScale, k);
          cur.eyeSquash = lerp(cur.eyeSquash, f.eyeSquash, k);
          cur.browAngle = lerp(cur.browAngle, f.browAngle, k);
          cur.browY = lerp(cur.browY, f.browY, k);
          cur.blush = lerp(cur.blush, f.blush, k);
          cur.tilt = lerp(cur.tilt, f.tilt, k);
          blushMat.opacity = cur.blush * 0.55;

          // Gaze: eyes fast, head medium, body slow.
          const gx = clamp(S.gazeT.x + S.tilt.x * 0.5, -1, 1);
          const gy = clamp(S.gazeT.y + S.tilt.y * 0.4, -1, 1);
          S.gaze.x = lerp(S.gaze.x, gx, 1 - Math.exp(-dt * 14));
          S.gaze.y = lerp(S.gaze.y, gy, 1 - Math.exp(-dt * 14));

          let blink = 1;
          const bp = t - S.blinkAt;
          if (bp > 0 && bp < 0.2) blink = 0.1 + (Math.abs(bp - 0.1) / 0.1) * 0.9;
          if (bp >= 0.2) S.blinkAt = t + 1.9 + Math.random() * 3;
          const level = clamp(voiceLevelRef?.current ?? 0, 0, 1);
          const eyePulse = moodNow === "love" ? 1 + Math.sin(t * 6) * 0.07 : 1;
          for (const [rig, side] of [[eyeL, -1], [eyeR, 1]] as const) {
            rig.group.position.x = side * 0.5 + S.gaze.x * 0.07;
            rig.group.position.y = 0.1 - S.gaze.y * 0.05;
            const winkSquash = moodNow === "wink" && side === 1 ? 0.55 : 1;
            rig.group.scale.set(
              cur.eyeScale * eyePulse,
              cur.eyeScale * cur.eyeSquash * blink * winkSquash * eyePulse,
              1
            );
            if (rig.parts.star.visible) rig.parts.star.rotation.z = Math.sin(t * 3) * 0.25;
            rig.brow.position.y = 0.62 + cur.browY;
            rig.brow.rotation.z = Math.PI / 2 + side * cur.browAngle;
            rig.brow.visible = ["thinking", "confused", "sad"].includes(moodNow);
          }
          // Mouth: voice level drives open mouth.
          const talk = moodNow === "talking" ? clamp(level > 0.02 ? level : 0.4 + Math.abs(Math.sin(t * 13)) * 0.5, 0, 1) : 0;
          if (mouthOpen.visible) {
            const base = f.mouth === "o" ? 0.75 : 1;
            mouthOpen.scale.set(1.25 * base, (0.55 + talk * 0.9) * base, 1);
          }
          mouthG.rotation.z = f.mouth === "smirk" ? -0.28 : f.mouth === "flat" && moodNow === "confused" ? 0.18 : 0;
          mouthG.position.x = f.mouth === "smirk" ? 0.08 : 0;

          if (!S.dragging) {
            S.drag.y += S.dragVelY;
            S.dragVelY *= Math.exp(-dt * 3);
            S.drag.y = lerp(S.drag.y, 0, 1 - Math.exp(-dt * 4.5));
            S.drag.x = lerp(S.drag.x, 0, 1 - Math.exp(-dt * 4.5));
          }
          S.squashVel += (-S.squash * 95 - S.squashVel * 9) * dt;
          S.squash += S.squashVel * dt;
          S.popVel += (-S.pop * 75 - S.popVel * 8) * dt;
          S.pop += S.popVel * dt;

          const danceT = (nowSec - S.danceStart) / 1.7;
          const dancing = danceT >= 0 && danceT < 1;
          const spin = dancing ? (1 - Math.pow(1 - danceT, 3)) * Math.PI * 4 : 0;
          const bounce = dancing ? Math.abs(Math.sin(danceT * Math.PI * 5)) * 0.3 : 0;
          const sp = reduced ? 0.25 : 1;
          let floatY = Math.sin(t * 1.8 * sp) * 0.07;
          let armLift = 0;
          switch (moodNow) {
            case "laugh": floatY += Math.abs(Math.sin(t * 11)) * 0.09; armLift = .6; break;
            case "excited": floatY += Math.abs(Math.sin(t * 8.5)) * 0.17; armLift = 1; break;
            case "angry": armLift = .7; break;
            case "happy": floatY += Math.abs(Math.sin(t * 6)) * 0.07; armLift = .5; break;
            case "love": floatY += Math.sin(t * 4.4) * 0.04; armLift = .4; break;
            case "sad": floatY -= 0.1; armLift = -.3; break;
            case "sleepy": floatY = Math.sin(t * 0.9) * 0.04 - 0.05; armLift = -.3; break;
            case "proud": floatY += 0.09; armLift = .85; break;
            case "surprised": floatY += 0.07; armLift = .95; break;
            case "talking": floatY += level * 0.05; break;
            default: break;
          }
          const shake = moodNow === "angry" ? Math.sin(t * 40) * 0.02 : moodNow === "dizzy" ? Math.sin(t * 5) * 0.1 : 0;
          bot.position.y = floatY + bounce;
          bot.scale.set(1 - S.squash * 0.04 + S.pop * 0.02, 1 + S.squash * 0.055 + S.pop * 0.03, 1 - S.squash * 0.04);
          bot.rotation.set(S.drag.x + S.gaze.y * 0.05, S.drag.y + spin + S.gaze.x * 0.14, cur.tilt + shake);
          headG.rotation.set(S.gaze.y * 0.16, S.gaze.x * 0.3, cur.tilt * 0.6);
          headG.position.y = 0.72 + Math.sin(t * 2.2 * sp) * 0.025;
          const wave = Math.sin(t * 2.2 * sp) * 0.12;
          armL.rotation.z = lerp(armL.rotation.z, 0.12 - armLift * 0.9 + wave, 1 - Math.exp(-dt * 8));
          armR.rotation.z = lerp(armR.rotation.z, -0.12 + armLift * 0.9 - wave, 1 - Math.exp(-dt * 8));
          shadow.scale.set(1.25 - floatY * 0.5, 0.55 - floatY * 0.22, 1);
          bokeh.rotation.y += dt * 0.02 * sp;
          glowMat.opacity = 0.2 + Math.sin(t * 2.2) * 0.06 + level * 0.18;
          faceLight.intensity = 4 + level * 9;

          if (burst.visible) {
            const p = burst.geometry.attributes.position;
            let alive = false;
            for (let i = 0; i < BURST; i++) {
              if (burstLife[i] <= 0) continue;
              alive = true;
              burstLife[i] -= dt;
              burstVel[i * 3 + 1] -= dt * 2.1;
              p.setXYZ(i, p.getX(i) + burstVel[i * 3] * dt, p.getY(i) + burstVel[i * 3 + 1] * dt, p.getZ(i) + burstVel[i * 3 + 2] * dt);
              if (burstLife[i] <= 0) p.setY(i, -99);
            }
            p.needsUpdate = true;
            burst.visible = alive;
          }

          renderer.render(scene, camera);
          if (first) { first = false; if (!disposed) setReady(true); }
        };
        animate();

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect(); io.disconnect();
          stage.removeEventListener("pointerdown", onDown);
          stage.removeEventListener("pointermove", onMoveStage);
          stage.removeEventListener("pointerup", onUp);
          stage.removeEventListener("pointercancel", onUp);
          window.removeEventListener("pointermove", onGlobalMove);
          window.removeEventListener("deviceorientation", onTilt);
          scene.traverse((obj: any) => {
            obj.geometry?.dispose?.();
            const m = obj.material;
            if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
            else m?.dispose?.();
          });
          glowTex.dispose();
          renderer.dispose();
        };
      } catch {
        if (!disposed) setFallback(true);
      }
    })();
    return () => { disposed = true; cleanup?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback) return <Robot mood={mood} compact={compact} pulse={pulse} />;

  return (
    <div className={`robot-wrap ${compact ? "compact" : ""}`} aria-label={`CuteBot mood: ${mood}`}>
      <div
        ref={stageRef}
        className={`robot3d-stage ${ready ? "ready" : ""}`}
        data-mood={mood}
        role="img"
        aria-label="CuteBot 3D robot — drag to rotate, tap to poke, double-tap to dance"
        title="Drag ghumao · tap karo · double-tap dance"
      >
        <canvas ref={canvasRef} className="robot3d-canvas" />
        {!ready && <div className="robot3d-loading" aria-hidden="true" />}
      </div>
      <div className="mood-label">{MOOD_LABEL[mood]}</div>
      {!compact && <div className="robot3d-hint">drag ghumao · tap = poke · double-tap = dance</div>}
    </div>
  );
}
