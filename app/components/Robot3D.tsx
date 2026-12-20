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

const MOOD_COLOR: Record<Mood, string> = {
  idle: "#cbd5e1", listening: "#bae6fd", thinking: "#c4b5fd", talking: "#e2e8f0",
  happy: "#fde68a", angry: "#fca5a5", laugh: "#fde68a", sad: "#93c5fd",
  sleepy: "#a5b4fc", surprised: "#f0abfc", wink: "#fde68a", love: "#f9a8d4",
  confused: "#fcd34d", smirk: "#cbd5e1", excited: "#fde68a", proud: "#fcd34d",
  shy: "#f9a8d4", dizzy: "#a5b4fc",
};

type EyeType = "normal" | "half" | "arcUp" | "arcDown" | "heart" | "star" | "round" | "spiral";
type FaceParams = {
  eye: EyeType; eyeScale: number; browY: number; browAngle: number;
  mouthW: number; mouthCurve: number; mouthOpen: number; mouthAsym: number; blush: number;
};
const FACE: Record<Mood, FaceParams> = {
  idle:      { eye:"normal", eyeScale:1,    browY:0,   browAngle:0,    mouthW:150, mouthCurve:42,  mouthOpen:.08, mouthAsym:0,   blush:.16 },
  listening: { eye:"normal", eyeScale:1.08, browY:-16, browAngle:0,    mouthW:72,  mouthCurve:8,   mouthOpen:.42, mouthAsym:0,   blush:.18 },
  thinking:  { eye:"normal", eyeScale:.92,  browY:-4,  browAngle:.24,  mouthW:104, mouthCurve:-8,  mouthOpen:.05, mouthAsym:18,  blush:.1 },
  talking:   { eye:"normal", eyeScale:1,    browY:-8,  browAngle:0,    mouthW:118, mouthCurve:18,  mouthOpen:.75, mouthAsym:0,   blush:.16 },
  happy:     { eye:"arcUp",  eyeScale:1,    browY:-24, browAngle:0,    mouthW:190, mouthCurve:72,  mouthOpen:.38, mouthAsym:0,   blush:.34 },
  angry:     { eye:"half",   eyeScale:1.05, browY:18,  browAngle:-.62, mouthW:168, mouthCurve:-54, mouthOpen:.12, mouthAsym:0,   blush:.06 },
  laugh:     { eye:"arcUp",  eyeScale:1.12, browY:-30, browAngle:0,    mouthW:224, mouthCurve:88,  mouthOpen:.95, mouthAsym:0,   blush:.42 },
  sad:       { eye:"half",   eyeScale:.9,   browY:8,   browAngle:.5,   mouthW:142, mouthCurve:-58, mouthOpen:.05, mouthAsym:0,   blush:.08 },
  sleepy:    { eye:"arcDown",eyeScale:1,    browY:18,  browAngle:.08,  mouthW:72,  mouthCurve:4,   mouthOpen:.5,  mouthAsym:0,   blush:.2 },
  surprised: { eye:"round",  eyeScale:1.25, browY:-42, browAngle:0,    mouthW:92,  mouthCurve:0,   mouthOpen:1,   mouthAsym:0,   blush:.28 },
  wink:      { eye:"normal", eyeScale:1,    browY:-14, browAngle:.18,  mouthW:168, mouthCurve:52,  mouthOpen:.18, mouthAsym:34,  blush:.3 },
  love:      { eye:"heart",  eyeScale:1.15, browY:-24, browAngle:0,    mouthW:178, mouthCurve:68,  mouthOpen:.34, mouthAsym:0,   blush:.62 },
  confused:  { eye:"round",  eyeScale:1,    browY:-8,  browAngle:.55,  mouthW:150, mouthCurve:-12, mouthOpen:.12, mouthAsym:28,  blush:.14 },
  smirk:     { eye:"half",   eyeScale:1,    browY:-10, browAngle:.34,  mouthW:190, mouthCurve:34,  mouthOpen:.1,  mouthAsym:58,  blush:.18 },
  excited:   { eye:"star",   eyeScale:1.18, browY:-34, browAngle:0,    mouthW:210, mouthCurve:82,  mouthOpen:.82, mouthAsym:0,   blush:.45 },
  proud:     { eye:"arcUp",  eyeScale:.96,  browY:-18, browAngle:0,    mouthW:176, mouthCurve:58,  mouthOpen:.16, mouthAsym:10,  blush:.3 },
  shy:       { eye:"arcDown",eyeScale:.94,  browY:8,   browAngle:.16,  mouthW:112, mouthCurve:36,  mouthOpen:.08, mouthAsym:0,   blush:.78 },
  dizzy:     { eye:"spiral", eyeScale:1.05, browY:2,   browAngle:.3,   mouthW:164, mouthCurve:-18, mouthOpen:.22, mouthAsym:30,  blush:.22 },
};

const REACTIONS: Mood[] = ["happy", "laugh", "surprised", "wink", "love", "excited", "shy", "dizzy"];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function Robot3D({ mood, compact, pulse = 0, voiceLevelRef, onReaction }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const propsRef = useRef({ mood, pulse, onReaction });
  propsRef.current = { mood, pulse, onReaction };

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      try {
        const THREE = await import("three");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        const stage = stageRef.current;
        const canvas = canvasRef.current;
        if (!stage || !canvas || disposed) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
        renderer.setClearColor(0x000000, 0);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
        camera.position.set(0, 0.18, 8.5);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

        scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.15));
        const key = new THREE.DirectionalLight(0xffffff, 3.2);
        key.position.set(3.5, 5, 5);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xdbeafe, 2.4);
        rim.position.set(-4, 2.5, -3);
        scene.add(rim);
        const auraLight = new THREE.PointLight(0xcbd5e1, 14, 9, 1.8);
        auraLight.position.set(0, 0.4, 2.6);
        scene.add(auraLight);

        const world = new THREE.Group();
        const bot = new THREE.Group();
        const bodyGroup = new THREE.Group();
        world.add(bot);
        bot.add(bodyGroup);
        scene.add(world);

        const shellMat = new THREE.MeshPhysicalMaterial({
          color: 0xe9edf3, roughness: 0.22, metalness: 0.02,
          clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25,
        });
        const greyMat = new THREE.MeshPhysicalMaterial({
          color: 0xb8bec8, roughness: 0.28, metalness: 0.18,
          clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 1,
        });
        const darkMat = new THREE.MeshPhysicalMaterial({
          color: 0x111318, roughness: 0.18, metalness: 0.25,
          clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3,
        });

        // Procedural glossy egg body (lathe profile, flattened in Z).
        const profile: [number, number][] = [
          [0.02,-1.58],[0.55,-1.52],[0.92,-1.32],[1.16,-0.98],[1.29,-0.5],
          [1.34,0],[1.31,0.55],[1.18,1.05],[0.94,1.42],[0.58,1.66],[0.02,1.76],
        ];
        const bodyGeo = new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), 72);
        const body = new THREE.Mesh(bodyGeo, shellMat);
        body.scale.set(1, 1, 0.82);
        body.castShadow = true;
        bodyGroup.add(body);

        // Panel seams + side pods (earless) with glowing dots.
        const seam = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.012, 8, 96), greyMat);
        seam.rotation.x = Math.PI / 2;
        seam.position.y = -0.72;
        seam.scale.set(1, 0.82, 1);
        bodyGroup.add(seam);
        for (const side of [-1, 1]) {
          const pod = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), greyMat);
          pod.position.set(side * 1.3, 0.32, 0);
          pod.scale.set(0.38, 1, 0.72);
          pod.castShadow = true;
          bodyGroup.add(pod);
          const dotMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), dotMat);
          dot.position.set(side * 1.43, 0.32, 0.08);
          bodyGroup.add(dot);
        }

        /* ---- Dynamic glass face: canvas texture on bent shape geometry ---- */
        const faceCanvas = document.createElement("canvas");
        faceCanvas.width = 1024; faceCanvas.height = 1024;
        const fctx = faceCanvas.getContext("2d")!;
        const faceTex = new THREE.CanvasTexture(faceCanvas);
        faceTex.colorSpace = THREE.SRGBColorSpace;
        faceTex.anisotropy = 4;

        // Subdivided plane so the bend is smooth across the whole face
        // (ShapeGeometry has no interior vertices — body poked through).
        const fw = 0.88, fh = 0.92;
        const faceGeo = new THREE.PlaneGeometry(fw * 2, fh * 2, 56, 56);
        {
          const pos = faceGeo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i);
            pos.setZ(i, 0.2 * (1 - (x / fw) ** 2) + 0.06 * (1 - (y / fh) ** 2));
          }
          faceGeo.computeVertexNormals();
        }
        const faceMat = new THREE.MeshPhysicalMaterial({
          map: faceTex, transparent: true, roughness: 0.08, metalness: 0.05,
          clearcoat: 0.65, clearcoatRoughness: 0.12, envMapIntensity: 0.5,
        });
        const face = new THREE.Mesh(faceGeo, faceMat);
        face.position.set(0, 0.3, 0.92);
        bodyGroup.add(face);

        // Arms with hands + fingers, pivoting at shoulders.
        function makeArm(side: number) {
          const g = new THREE.Group();
          g.position.set(side * 1.24, -0.18, 0.05);
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.52, 8, 24), shellMat);
          arm.position.set(side * 0.34, -0.42, 0);
          arm.rotation.z = side * 0.62;
          arm.castShadow = true;
          g.add(arm);
          const hand = new THREE.Group();
          hand.position.set(side * 0.6, -0.72, 0.04);
          const palm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 28, 22), shellMat);
          palm.scale.set(1, 1.12, 0.72);
          palm.castShadow = true;
          hand.add(palm);
          for (let i = -1; i <= 1; i++) {
            const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.13, 6, 12), shellMat);
            finger.position.set(i * 0.11, -0.24, 0.03);
            finger.rotation.z = i * 0.22;
            hand.add(finger);
          }
          g.add(hand);
          bodyGroup.add(g);
          return g;
        }
        const armL = makeArm(-1);
        const armR = makeArm(1);

        // Feet + chest core.
        for (const side of [-1, 1]) {
          const foot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), greyMat);
          foot.position.set(side * 0.52, -1.66, 0.22);
          foot.scale.set(1.15, 0.42, 1.35);
          foot.castShadow = true;
          bodyGroup.add(foot);
        }
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 12, 48), darkMat);
        coreRing.position.set(0, -1.02, 0.92);
        bodyGroup.add(coreRing);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 22), coreMat);
        core.position.set(0, -1.02, 0.95);
        core.scale.z = 0.55;
        bodyGroup.add(core);

        // Holographic rings with tick marks + orbiting orbs.
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.85 });
        const rings: any[] = [];
        const ringSpecs = [
          { r: 1.86, tube: 0.014, rx: 1.25, rz: 0.25, speed: 0.35 },
          { r: 2.02, tube: 0.01, rx: 1.62, rz: -0.5, speed: -0.24 },
          { r: 1.68, tube: 0.012, rx: 0.5, rz: 0.9, speed: 0.5 },
        ];
        for (const spec of ringSpecs) {
          const holder = new THREE.Group();
          const ring = new THREE.Mesh(new THREE.TorusGeometry(spec.r, spec.tube, 8, 160), ringMat);
          holder.add(ring);
          const tickGeo = new THREE.BoxGeometry(0.018, 0.09, 0.018);
          const ticks = new THREE.InstancedMesh(tickGeo, ringMat, 36);
          const m4 = new THREE.Matrix4();
          for (let i = 0; i < 36; i++) {
            const a = (i / 36) * Math.PI * 2;
            m4.makeRotationZ(a);
            m4.setPosition(Math.cos(a) * spec.r, Math.sin(a) * spec.r, 0);
            ticks.setMatrixAt(i, m4);
          }
          holder.add(ticks);
          holder.rotation.set(spec.rx, 0, spec.rz);
          holder.userData = spec;
          world.add(holder);
          rings.push(holder);
        }
        const halo = new THREE.Group();
        const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.02, 10, 80), ringMat);
        halo.add(haloRing);
        const orbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 3; i++) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), orbMat);
          const a = (i / 3) * Math.PI * 2;
          orb.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
          halo.add(orb);
        }
        halo.position.y = 1.94;
        halo.rotation.x = 1.15;
        world.add(halo);

        // Aura glow sprite.
        const glowCanvas = document.createElement("canvas");
        glowCanvas.width = glowCanvas.height = 256;
        const gctx = glowCanvas.getContext("2d")!;
        const grad = gctx.createRadialGradient(128, 128, 8, 128, 128, 128);
        grad.addColorStop(0, "rgba(255,255,255,.85)");
        grad.addColorStop(0.45, "rgba(255,255,255,.28)");
        grad.addColorStop(1, "rgba(255,255,255,0)");
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 256, 256);
        const glowTex = new THREE.CanvasTexture(glowCanvas);
        const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xcbd5e1, transparent: true, opacity: 0.75, depthWrite: false });
        const glow = new THREE.Sprite(glowMat);
        glow.scale.set(5.6, 5.6, 1);
        glow.position.z = -1.4;
        world.add(glow);

        // Particle galaxy (spiral) + starfield.
        function makePoints(count: number, size: number, opacity: number) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
          geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
          const mat = new THREE.PointsMaterial({
            size, vertexColors: true, transparent: true, opacity,
            blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
          });
          const pts = new THREE.Points(geo, mat);
          return pts;
        }
        const galaxy = makePoints(900, 0.052, 0.95);
        {
          const p = galaxy.geometry.attributes.position;
          const c = galaxy.geometry.attributes.color;
          const col = new THREE.Color();
          for (let i = 0; i < 900; i++) {
            const arm = i % 3;
            const t = Math.random();
            const radius = 1.9 + t * 1.7;
            const angle = arm * ((Math.PI * 2) / 3) + t * 2.6 + (Math.random() - 0.5) * 0.35;
            p.setXYZ(i, Math.cos(angle) * radius, (Math.random() - 0.5) * 1.5 + Math.sin(t * 5) * 0.22, Math.sin(angle) * radius * 0.55 - 0.5);
            col.setHSL(0.58 + Math.random() * 0.14, 0.45, 0.38 + Math.random() * 0.38);
            c.setXYZ(i, col.r, col.g, col.b);
          }
        }
        world.add(galaxy);
        const stars = makePoints(420, 0.028, 0.7);
        {
          const p = stars.geometry.attributes.position;
          const c = stars.geometry.attributes.color;
          for (let i = 0; i < 420; i++) {
            const r = 4 + Math.random() * 3;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            p.setXYZ(i, r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.7, r * Math.sin(phi) * Math.sin(theta) - 2);
            const b = 0.45 + Math.random() * 0.55;
            c.setXYZ(i, b, b, b * 1.05);
          }
        }
        scene.add(stars);

        // Energy burst particles (send pulse + poke).
        const BURST = 240;
        const burst = makePoints(BURST, 0.05, 0.95);
        const burstVel = new Float32Array(BURST * 3);
        const burstLife = new Float32Array(BURST);
        burst.visible = false;
        world.add(burst);
        function fireBurst(originY: number, power: number, colorHex: string) {
          const p = burst.geometry.attributes.position;
          const c = burst.geometry.attributes.color;
          const col = new THREE.Color(colorHex);
          for (let i = 0; i < BURST; i++) {
            p.setXYZ(i, (Math.random() - 0.5) * 0.5, originY, 0.7);
            const a = Math.random() * Math.PI * 2;
            const sp = (0.7 + Math.random() * 1.9) * power;
            burstVel[i * 3] = Math.cos(a) * sp;
            burstVel[i * 3 + 1] = Math.abs(Math.sin(a)) * sp * 0.9 + 0.7;
            burstVel[i * 3 + 2] = (Math.random() - 0.5) * sp;
            burstLife[i] = 0.7 + Math.random() * 0.8;
            c.setXYZ(i, col.r, col.g, col.b);
          }
          p.needsUpdate = true; c.needsUpdate = true;
          burst.visible = true;
        }

        // Floor: soft shadow catcher + hologram platform rings.
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(9, 9),
          new THREE.ShadowMaterial({ opacity: 0.13 })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -1.94;
        floor.receiveShadow = true;
        scene.add(floor);
        const platformMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4 });
        for (const r of [1.35, 1.62]) {
          const disc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 96), platformMat);
          disc.rotation.x = Math.PI / 2;
          disc.position.y = -1.92;
          scene.add(disc);
        }

        /* ---------------- Face painting ---------------- */
        function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
          ctx.beginPath();
          ctx.moveTo(cx, cy + s * 0.85);
          ctx.bezierCurveTo(cx - s * 1.3, cy, cx - s * 0.75, cy - s, cx, cy - s * 0.35);
          ctx.bezierCurveTo(cx + s * 0.75, cy - s, cx + s * 1.3, cy, cx, cy + s * 0.85);
          ctx.closePath(); ctx.fill();
        }
        function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? r : r * 0.46;
            const a = (Math.PI / 5) * i - Math.PI / 2 + rot;
            const x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.closePath(); ctx.fill();
        }
        function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
          ctx.beginPath();
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.arcTo(x, y, x + w, y, r);
          ctx.closePath();
        }

        const cur: FaceParams = { ...FACE.idle };
        let eyePop = 1;
        function drawFace(moodNow: Mood, t: number, gazeX: number, gazeY: number, blink: number, level: number) {
          const ctx = fctx;
          const W = 1024;
          ctx.clearRect(0, 0, W, W);
          // Glass background.
          const bg = ctx.createRadialGradient(512, 330, 80, 512, 512, 760);
          bg.addColorStop(0, "#3a4049"); bg.addColorStop(0.42, "#15171c"); bg.addColorStop(1, "#020304");
          roundRect(ctx, 18, 18, W - 36, W - 36, 250);
          ctx.fillStyle = bg; ctx.fill();
          ctx.save();
          roundRect(ctx, 18, 18, W - 36, W - 36, 250); ctx.clip();
          // Hologram dot grid + scanlines.
          ctx.fillStyle = "rgba(255,255,255,.045)";
          for (let x = 70; x < W; x += 46) for (let y = 70; y < W; y += 46) {
            ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = "rgba(255,255,255,.025)";
          for (let y = 0; y < W; y += 7) ctx.fillRect(0, y, W, 2);
          // Glass reflections.
          ctx.save();
          ctx.translate(330, 150); ctx.rotate(-0.32);
          const refl = ctx.createRadialGradient(0, 0, 10, 0, 0, 330);
          refl.addColorStop(0, "rgba(255,255,255,.34)"); refl.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = refl;
          ctx.beginPath(); ctx.ellipse(0, 0, 340, 92, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = "rgba(255,255,255,.06)";
          ctx.save(); ctx.translate(150, 512); ctx.rotate(0.1); ctx.fillRect(-16, -460, 32, 920); ctx.restore();

          const gx = gazeX * 34, gy = gazeY * 24;
          // Blush cheeks.
          for (const cx of [205, 819]) {
            const bl = ctx.createRadialGradient(cx, 640, 4, cx, 640, 86);
            const pink = moodNow === "shy" || moodNow === "love";
            bl.addColorStop(0, pink ? `rgba(244,160,184,${cur.blush})` : `rgba(255,255,255,${cur.blush * 0.5})`);
            bl.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = bl;
            ctx.beginPath(); ctx.ellipse(cx, 640, 88, 48, 0, 0, Math.PI * 2); ctx.fill();
          }

          ctx.shadowColor = "rgba(255,255,255,.95)";
          ctx.shadowBlur = 34;
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#ffffff";
          ctx.lineCap = "round";

          // Brows.
          const browAlpha = ["happy","laugh","love","excited","proud","sleepy","shy"].includes(moodNow) ? 0.38 : 0.95;
          ctx.globalAlpha = browAlpha;
          ctx.lineWidth = 26;
          for (const side of [-1, 1]) {
            const cx = 512 + side * 168 + gx * 0.5;
            const cy = 318 + cur.browY + gy * 0.4;
            const ang = side * cur.browAngle + (moodNow === "angry" ? -side * 0.12 : 0);
            ctx.beginPath();
            ctx.moveTo(cx - 72, cy + Math.sin(ang) * 72);
            ctx.quadraticCurveTo(cx, cy - 20, cx + 72, cy - Math.sin(ang) * 72);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          // Eyes.
          const eyeY = 468 + gy;
          for (const side of [-1, 1]) {
            const cx = 512 + side * 168 + gx;
            const s = cur.eyeScale * eyePop;
            const winkEye = moodNow === "wink" && side === 1;
            const smirkEye = moodNow === "smirk" && side === 1;
            ctx.save();
            ctx.translate(cx, eyeY);
            ctx.scale(s, s * blink);
            if (winkEye || smirkEye || cur.eye === "arcUp") {
              ctx.lineWidth = 34;
              ctx.beginPath(); ctx.moveTo(-62, 16); ctx.quadraticCurveTo(0, -58, 62, 16); ctx.stroke();
            } else if (cur.eye === "arcDown") {
              ctx.lineWidth = 32;
              ctx.beginPath(); ctx.moveTo(-58, -14); ctx.quadraticCurveTo(0, 40, 58, -14); ctx.stroke();
            } else if (cur.eye === "heart") {
              heart(ctx, 0, 0, 58 + Math.sin(t * 6) * 4);
            } else if (cur.eye === "star") {
              star(ctx, 0, 0, 64, Math.sin(t * 3) * 0.22);
            } else if (cur.eye === "spiral") {
              if (side < 0) {
                ctx.lineWidth = 17;
                ctx.beginPath();
                for (let a = 0; a < Math.PI * 5.2; a += 0.18) {
                  const r = 4 + a * 3.4;
                  const x = Math.cos(a + t * 2.4) * r, y = Math.sin(a + t * 2.4) * r;
                  if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.stroke();
              } else {
                ctx.lineWidth = 30;
                ctx.beginPath();
                ctx.moveTo(-42, -42); ctx.lineTo(42, 42);
                ctx.moveTo(42, -42); ctx.lineTo(-42, 42);
                ctx.stroke();
              }
            } else if (cur.eye === "round") {
              const r = moodNow === "confused" && side === 1 ? 38 : 58;
              ctx.beginPath(); ctx.arc(0, moodNow === "confused" && side === 1 ? 18 : 0, r, 0, Math.PI * 2); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = "#111318";
              ctx.beginPath(); ctx.arc(gx * 0.35, (moodNow === "confused" && side === 1 ? 18 : 0) + 5 + gy * 0.3, r * 0.38, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.beginPath(); ctx.arc(-16, -20, 11, 0, Math.PI * 2); ctx.fill();
            } else {
              const h = cur.eye === "half" ? 78 : 138;
              roundRect(ctx, -50, -h / 2, 100, h, 38); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = "rgba(210,232,255,.9)";
              roundRect(ctx, -50, -h / 2, 100, Math.min(44, h * 0.42), 30); ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.beginPath(); ctx.arc(20, -h / 2 + 28, 13, 0, Math.PI * 2); ctx.fill();
              if (cur.eye === "half") {
                ctx.fillStyle = "rgba(5,6,8,.92)";
                roundRect(ctx, -54, -h / 2 - 10, 108, 26, 12); ctx.fill();
              }
            }
            ctx.restore();
            ctx.shadowBlur = 34;
            ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#ffffff";
          }

          // Mouth (+ voice waveform when talking).
          const mx = 512 + gx * 0.55, my = 682 + gy * 0.5;
          const talkLevel = moodNow === "talking" ? clamp(level > 0.02 ? level : 0.35 + Math.abs(Math.sin(t * 13)) * 0.45, 0, 1) : 0;
          const open = clamp(cur.mouthOpen + talkLevel * 0.75, 0, 1.25);
          if (open > 0.24) {
            const w = cur.mouthW, h = 34 + open * 104;
            ctx.beginPath();
            ctx.moveTo(mx - w, my - 8);
            ctx.quadraticCurveTo(mx, my + h * 1.25, mx + w, my - 8 + cur.mouthAsym * 0.4);
            ctx.quadraticCurveTo(mx, my + h * 0.32, mx - w, my - 8);
            ctx.closePath(); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#101216";
            ctx.beginPath(); ctx.ellipse(mx, my + h * 0.42, w * 0.52, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
            if (moodNow === "talking") {
              // Lip-sync-ish equalizer inside the mouth.
              ctx.fillStyle = "#ffffff";
              for (let i = 0; i < 7; i++) {
                const bx = mx + (i - 3) * 30;
                const bh = 12 + Math.abs(Math.sin(t * 16 + i * 1.4)) * 44 * (0.35 + talkLevel);
                roundRect(ctx, bx - 8, my + h * 0.42 - bh / 2, 16, bh, 8); ctx.fill();
              }
            } else if (moodNow === "laugh" || moodNow === "excited") {
              ctx.fillStyle = "rgba(244,160,184,.85)";
              ctx.beginPath(); ctx.ellipse(mx, my + h * 0.62, w * 0.34, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
            }
          } else {
            ctx.lineWidth = 27;
            ctx.beginPath();
            ctx.moveTo(mx - cur.mouthW, my - cur.mouthAsym * 0.5);
            ctx.quadraticCurveTo(mx, my + cur.mouthCurve * 1.7, mx + cur.mouthW, my + cur.mouthAsym);
            ctx.stroke();
          }
          ctx.shadowBlur = 0;

          // Accessories.
          const bob = Math.sin(t * 3.2) * 12;
          ctx.fillStyle = "rgba(255,255,255,.92)";
          ctx.font = "900 92px system-ui, sans-serif";
          ctx.textAlign = "center";
          if (moodNow === "thinking") {
            for (let i = 0; i < 3; i++) {
              const r = 13 + i * 7 + Math.sin(t * 5 + i) * 3;
              ctx.beginPath(); ctx.arc(842 + i * 52, 238 - i * 46 + bob * 0.4, r, 0, Math.PI * 2); ctx.fill();
            }
          } else if (moodNow === "sleepy") {
            ctx.globalAlpha = 0.85;
            ctx.font = "900 76px system-ui, sans-serif";
            ctx.fillText("z", 838, 250 + bob);
            ctx.font = "900 104px system-ui, sans-serif";
            ctx.fillText("Z", 910, 168 + bob * 1.3);
            ctx.globalAlpha = 1;
          } else if (moodNow === "surprised") ctx.fillText("?!", 872, 238 + bob);
          else if (moodNow === "confused") {
            ctx.fillText("?", 882, 232 + bob);
            ctx.fillStyle = "rgba(160,196,232,.95)";
            ctx.beginPath();
            ctx.moveTo(132, 360 + bob);
            ctx.quadraticCurveTo(172, 432 + bob, 132, 458 + bob);
            ctx.quadraticCurveTo(92, 432 + bob, 132, 360 + bob);
            ctx.fill();
          } else if (moodNow === "laugh") {
            ctx.font = "900 64px system-ui, sans-serif";
            ctx.fillText("ha!", 862, 226 + bob);
          } else if (moodNow === "love") {
            ctx.fillStyle = "rgba(249,168,212,.95)";
            heart(ctx, 862, 210 + bob, 42);
            heart(ctx, 150, 262 - bob, 30);
          } else if (moodNow === "excited" || moodNow === "proud") {
            ctx.fillStyle = "rgba(253,230,138,.95)";
            star(ctx, 862, 214 + bob, 46, t * 0.8);
            star(ctx, 148, 258 - bob, 32, -t * 0.7);
          } else if (moodNow === "angry") {
            ctx.strokeStyle = "rgba(255,255,255,.75)";
            ctx.lineWidth = 15;
            for (const sx of [150, 874]) {
              ctx.beginPath();
              ctx.moveTo(sx, 300);
              ctx.quadraticCurveTo(sx - 24, 238 + bob, sx + 6, 178 + bob);
              ctx.stroke();
            }
          } else if (moodNow === "dizzy") {
            ctx.fillStyle = "rgba(255,255,255,.9)";
            for (let i = 0; i < 3; i++) {
              const a = t * 2.6 + (i * Math.PI * 2) / 3;
              star(ctx, 512 + Math.cos(a) * 250, 150 + Math.sin(a) * 42, 24, a);
            }
          }
          ctx.restore();
          // Rim light stroke.
          roundRect(ctx, 18, 18, W - 36, W - 36, 250);
          ctx.strokeStyle = "rgba(255,255,255,.22)";
          ctx.lineWidth = 5;
          ctx.stroke();
          faceTex.needsUpdate = true;
        }

        /* ---------------- Interaction state ---------------- */
        const S = {
          gaze: { x: 0, y: 0 }, gazeTarget: { x: 0, y: 0 },
          head: { x: 0, y: 0 }, bodyRot: { x: 0, y: 0 },
          dragRot: { x: 0, y: 0 }, dragVel: { x: 0, y: 0 },
          dragging: false, downAt: 0, downX: 0, downY: 0, moved: 0, lastTap: 0,
          squash: 0, squashVel: 0, pop: 0, popVel: 0,
          danceStart: -10, overrideMood: null as Mood | null, overrideUntil: 0,
          lastMood: propsRef.current.mood as Mood, lastPulse: propsRef.current.pulse,
          blinkAt: 2 + Math.random() * 2.5, tilt: { x: 0, y: 0 }, tiltAsked: false,
          visible: true, audio: null as AudioContext | null,
        };
        const moodColor = new THREE.Color(MOOD_COLOR.idle);
        const moodColorTarget = new THREE.Color(MOOD_COLOR.idle);

        function blip(freq: number) {
          try {
            S.audio ??= new (window.AudioContext || (window as any).webkitAudioContext)();
            const ctx = S.audio;
            if (ctx.state === "suspended") void ctx.resume();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.6, ctx.currentTime + 0.14);
            gain.gain.setValueAtTime(0.0001, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
            osc.connect(gain).connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + 0.24);
          } catch { /* sound is optional */ }
        }
        function poke() {
          const reaction = REACTIONS[Math.floor(Math.random() * REACTIONS.length)];
          S.overrideMood = reaction;
          S.overrideUntil = performance.now() / 1000 + 1.15;
          S.squashVel -= 7.5;
          S.popVel += 3.2;
          fireBurst(0.5, 0.85, MOOD_COLOR[reaction]);
          blip(520 + Math.random() * 420);
          propsRef.current.onReaction?.(reaction);
        }
        function dance(now: number) {
          S.danceStart = now;
          S.overrideMood = "excited";
          S.overrideUntil = now + 1.7;
          fireBurst(0.1, 1.25, MOOD_COLOR.excited);
          blip(660); setTimeout(() => blip(880), 130); setTimeout(() => blip(990), 270);
          propsRef.current.onReaction?.("excited");
        }

        const onPointerDown = (e: PointerEvent) => {
          S.dragging = true; S.moved = 0;
          S.downAt = performance.now(); S.downX = e.clientX; S.downY = e.clientY;
          stage.setPointerCapture?.(e.pointerId);
          if (!S.tiltAsked) {
            S.tiltAsked = true;
            const DOE = window.DeviceOrientationEvent as any;
            if (DOE && typeof DOE.requestPermission === "function") DOE.requestPermission().catch(() => {});
          }
        };
        const onPointerMoveStage = (e: PointerEvent) => {
          if (!S.dragging) return;
          const dx = e.clientX - S.downX, dy = e.clientY - S.downY;
          S.moved = Math.max(S.moved, Math.hypot(dx, dy));
          S.dragRot.y = clamp(dx * 0.009, -1.15, 1.15);
          S.dragRot.x = clamp(dy * 0.006, -0.55, 0.55);
          S.dragVel.y = dx * 0.0006;
        };
        const onPointerUp = () => {
          if (!S.dragging) return;
          S.dragging = false;
          const now = performance.now() / 1000;
          const quick = performance.now() - S.downAt < 320;
          if (quick && S.moved < 14) {
            if (now - S.lastTap < 0.38) { S.lastTap = 0; dance(now); }
            else { S.lastTap = now; poke(); }
          }
        };
        const onGlobalMove = (e: PointerEvent) => {
          const r = stage.getBoundingClientRect();
          S.gazeTarget.x = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
          S.gazeTarget.y = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1);
        };
        const onTilt = (e: DeviceOrientationEvent) => {
          if (e.gamma == null || e.beta == null) return;
          S.tilt.x = clamp(e.gamma / 38, -1, 1);
          S.tilt.y = clamp((e.beta - 42) / 42, -1, 1);
        };
        stage.addEventListener("pointerdown", onPointerDown);
        stage.addEventListener("pointermove", onPointerMoveStage);
        stage.addEventListener("pointerup", onPointerUp);
        stage.addEventListener("pointercancel", onPointerUp);
        window.addEventListener("pointermove", onGlobalMove, { passive: true });
        window.addEventListener("deviceorientation", onTilt);

        const resize = () => {
          const w = stage.clientWidth || 300;
          const h = stage.clientHeight || 300;
          const dprCap = w < 220 ? 1.6 : 2;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.position.z = w < 220 ? 8.9 : 8.5;
          camera.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(stage);
        const io = new IntersectionObserver((entries) => { S.visible = entries[0]?.isIntersecting ?? true; });
        io.observe(stage);

        /* ---------------- Animation loop ---------------- */
        let lastNow = performance.now();
        const startNow = lastNow;
        let raf = 0;
        let frame = 0;
        let firstFrame = true;
        const animate = () => {
          raf = requestAnimationFrame(animate);
          if (!S.visible || document.hidden) return;
          const nowMs = performance.now();
          const dt = Math.min((nowMs - lastNow) / 1000, 0.05);
          lastNow = nowMs;
          const t = (nowMs - startNow) / 1000;
          frame++;

          const nowSec = performance.now() / 1000;
          const moodNow: Mood = S.overrideMood && nowSec < S.overrideUntil ? S.overrideMood : propsRef.current.mood;
          if (moodNow !== S.lastMood) {
            S.lastMood = moodNow;
            S.popVel += 2.4;
            eyePop = 0.55;
            moodColorTarget.set(MOOD_COLOR[moodNow]);
          }
          if (propsRef.current.pulse !== S.lastPulse) {
            S.lastPulse = propsRef.current.pulse;
            fireBurst(-1.7, 1.15, MOOD_COLOR[moodNow]);
            S.popVel += 1.8;
          }
          moodColor.lerp(moodColorTarget, 1 - Math.exp(-dt * 5));
          auraLight.color.copy(moodColor);
          ringMat.color.copy(moodColor);
          glowMat.color.copy(moodColor);
          coreMat.color.copy(moodColor);
          platformMat.color.copy(moodColor);

          // Face parameter morph.
          const target = FACE[moodNow];
          const k = 1 - Math.exp(-dt * 9);
          cur.eye = target.eye;
          cur.eyeScale = lerp(cur.eyeScale, target.eyeScale, k);
          cur.browY = lerp(cur.browY, target.browY, k);
          cur.browAngle = lerp(cur.browAngle, target.browAngle, k);
          cur.mouthW = lerp(cur.mouthW, target.mouthW, k);
          cur.mouthCurve = lerp(cur.mouthCurve, target.mouthCurve, k);
          cur.mouthOpen = lerp(cur.mouthOpen, target.mouthOpen, k);
          cur.mouthAsym = lerp(cur.mouthAsym, target.mouthAsym, k);
          cur.blush = lerp(cur.blush, target.blush, k);
          eyePop = lerp(eyePop, 1, 1 - Math.exp(-dt * 10));

          // Tracking with different damping: eyes fast, head medium, body slow.
          const gxT = clamp(S.gazeTarget.x + S.tilt.x * 0.55, -1, 1);
          const gyT = clamp(S.gazeTarget.y + S.tilt.y * 0.45, -1, 1);
          S.gaze.x = lerp(S.gaze.x, gxT, 1 - Math.exp(-dt * 16));
          S.gaze.y = lerp(S.gaze.y, gyT, 1 - Math.exp(-dt * 16));
          S.head.y = lerp(S.head.y, gxT * 0.42, 1 - Math.exp(-dt * 6));
          S.head.x = lerp(S.head.x, gyT * 0.26, 1 - Math.exp(-dt * 6));
          S.bodyRot.y = lerp(S.bodyRot.y, gxT * 0.16, 1 - Math.exp(-dt * 2.6));
          S.bodyRot.x = lerp(S.bodyRot.x, gyT * 0.08, 1 - Math.exp(-dt * 2.6));

          // Drag spring-back.
          if (!S.dragging) {
            S.dragRot.y += S.dragVel.y;
            S.dragVel.y *= Math.exp(-dt * 3);
            S.dragRot.y = lerp(S.dragRot.y, 0, 1 - Math.exp(-dt * 4.2));
            S.dragRot.x = lerp(S.dragRot.x, 0, 1 - Math.exp(-dt * 4.2));
          }
          // Squash + pop springs.
          S.squashVel += (-S.squash * 90 - S.squashVel * 9) * dt;
          S.squash += S.squashVel * dt;
          S.popVel += (-S.pop * 70 - S.popVel * 8) * dt;
          S.pop += S.popVel * dt;

          const danceT = (nowSec - S.danceStart) / 1.7;
          const dancing = danceT >= 0 && danceT < 1;
          const danceSpin = dancing ? (1 - Math.pow(1 - danceT, 3)) * Math.PI * 4 : 0;
          const danceBounce = dancing ? Math.abs(Math.sin(danceT * Math.PI * 5)) * 0.34 : 0;

          const level = clamp(voiceLevelRef?.current ?? 0, 0, 1);
          const speed = reduced ? 0.25 : 1;
          let floatY = Math.sin(t * 1.7 * speed) * 0.09;
          let tiltZ = Math.sin(t * 1.1 * speed) * 0.025;
          let armWave = Math.sin(t * 2.1 * speed) * 0.14;
          let armLift = 0;
          switch (moodNow) {
            case "talking": floatY += Math.abs(Math.sin(t * 9)) * 0.035 + level * 0.05; break;
            case "laugh": floatY += Math.abs(Math.sin(t * 11)) * 0.11; armLift = 0.5; break;
            case "excited": floatY += Math.abs(Math.sin(t * 8.5)) * 0.2; armLift = 1; break;
            case "angry": tiltZ += Math.sin(t * 42) * 0.035; armLift = 0.65; break;
            case "thinking": tiltZ += Math.sin(t * 2.2) * 0.09; break;
            case "listening": tiltZ += Math.sin(t * 1.8) * 0.07; floatY += 0.04; break;
            case "love": floatY += Math.sin(t * 4.4) * 0.045; armLift = 0.35; break;
            case "shy": tiltZ += Math.sin(t * 2.4) * 0.08; floatY -= 0.04; break;
            case "dizzy": tiltZ += Math.sin(t * 5.2) * 0.16; break;
            case "sad": floatY -= 0.12; tiltZ -= 0.06; armLift = -0.35; break;
            case "sleepy": floatY = Math.sin(t * 0.85) * 0.05 - 0.05; armLift = -0.3; break;
            case "proud": floatY += 0.1 + Math.sin(t * 2) * 0.03; armLift = 0.8; break;
            case "smirk": tiltZ += 0.07 + Math.sin(t * 2.6) * 0.03; break;
            case "confused": tiltZ += Math.sin(t * 3.4) * 0.11; break;
            case "surprised": floatY += 0.08; armLift = 0.9; break;
            case "happy": floatY += Math.abs(Math.sin(t * 6)) * 0.08; armLift = 0.45; break;
            case "wink": tiltZ -= 0.06; armLift = 0.4; break;
            default: break;
          }

          const squashY = 1 + S.squash * 0.055 + S.pop * 0.035;
          const squashX = 1 - S.squash * 0.04 + S.pop * 0.02;
          bot.position.y = floatY + danceBounce;
          bot.scale.set(squashX, squashY, squashX);
          bot.rotation.set(
            S.bodyRot.x + S.dragRot.x,
            S.bodyRot.y + S.dragRot.y + danceSpin,
            tiltZ
          );
          bodyGroup.rotation.set(S.head.x * 0.55, S.head.y * 0.6, 0);
          armL.rotation.z = lerp(armL.rotation.z, -armLift * 0.85 + armWave, 1 - Math.exp(-dt * 8));
          armR.rotation.z = lerp(armR.rotation.z, armLift * 0.85 - armWave, 1 - Math.exp(-dt * 8));
          armL.rotation.x = Math.sin(t * 1.9) * 0.12;
          armR.rotation.x = Math.cos(t * 1.7) * 0.12;
          core.scale.setScalar(1 + Math.sin(t * 4) * 0.14 + level * 0.5);
          core.scale.z = 0.55;

          for (const ring of rings) {
            ring.rotation.z += dt * ring.userData.speed * speed;
            ring.rotation.y += dt * ring.userData.speed * 0.55 * speed;
            const pulseScale = 1 + Math.sin(t * 2.4 + ring.userData.r) * 0.018 + level * 0.05;
            ring.scale.setScalar(pulseScale);
          }
          halo.rotation.z += dt * (moodNow === "thinking" ? 2.4 : 0.7) * speed;
          halo.position.y = 1.94 + Math.sin(t * 1.7) * 0.06 + floatY * 0.6;
          galaxy.rotation.y += dt * 0.11 * speed;
          galaxy.rotation.z = Math.sin(t * 0.24) * 0.08;
          stars.rotation.y -= dt * 0.012 * speed;
          glowMat.opacity = 0.32 + Math.sin(t * 2.2) * 0.08 + level * 0.2;
          const glowScale = 5.4 + Math.sin(t * 1.8) * 0.35 + level * 0.8;
          glow.scale.set(glowScale, glowScale, 1);
          auraLight.intensity = 6 + Math.sin(t * 2.6) * 1.6 + level * 12;

          // Burst physics.
          if (burst.visible) {
            const p = burst.geometry.attributes.position;
            let alive = false;
            for (let i = 0; i < BURST; i++) {
              if (burstLife[i] <= 0) continue;
              alive = true;
              burstLife[i] -= dt;
              burstVel[i * 3 + 1] -= dt * 2.1;
              p.setXYZ(
                i,
                p.getX(i) + burstVel[i * 3] * dt,
                p.getY(i) + burstVel[i * 3 + 1] * dt,
                p.getZ(i) + burstVel[i * 3 + 2] * dt
              );
              if (burstLife[i] <= 0) p.setY(i, -99);
            }
            p.needsUpdate = true;
            burst.visible = alive;
          }

          // Blink + face redraw at ~30fps (every 2nd frame).
          let blink = 1;
          const blinkPhase = t - S.blinkAt;
          if (blinkPhase > 0 && blinkPhase < 0.22) blink = 0.08 + Math.abs(blinkPhase - 0.11) / 0.11 * 0.92;
          if (blinkPhase >= 0.22) S.blinkAt = t + 1.8 + Math.random() * 3.2;
          if (frame % 2 === 0 || moodNow === "talking") {
            drawFace(moodNow, t, S.gaze.x, S.gaze.y, blink, level);
          }

          renderer.render(scene, camera);
          if (firstFrame) { firstFrame = false; if (!disposed) setReady(true); }
        };
        animate();

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect(); io.disconnect();
          stage.removeEventListener("pointerdown", onPointerDown);
          stage.removeEventListener("pointermove", onPointerMoveStage);
          stage.removeEventListener("pointerup", onPointerUp);
          stage.removeEventListener("pointercancel", onPointerUp);
          window.removeEventListener("pointermove", onGlobalMove);
          window.removeEventListener("deviceorientation", onTilt);
          scene.traverse((obj: any) => {
            obj.geometry?.dispose?.();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
            else { mat?.map?.dispose?.(); mat?.dispose?.(); }
          });
          faceTex.dispose(); glowTex.dispose();
          pmrem.dispose();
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
