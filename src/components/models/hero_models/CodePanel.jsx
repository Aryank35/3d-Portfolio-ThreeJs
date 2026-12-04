import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/*
  A floating holographic code editor. It types code, runs a build, deploys,
  then moves on to the next snippet. The current phase is written into
  `moodRef` so the avatar can react (glance at the code, think, celebrate).
*/

const SNIPPETS = [
  {
    file: "aryan.js",
    code: [
      "const aryan = {",
      '  role: "Software Engineer",',
      '  stack: ["React", "Three.js", "Node"],',
      '  loves: "clean code & 3D",',
      "};",
      "",
      "export function build(idea) {",
      "  return ship(aryan.craft(idea));",
      "}",
    ],
    run: "npm run build",
    ok: "✓ built in 1.2s  ·  0 errors",
  },
  {
    file: "Scene.jsx",
    code: [
      "function Scene() {",
      '  const [mood, setMood] = useState("curious");',
      "",
      "  useFrame(() => head.lookAt(cursor));",
      "",
      "  return <Avatar mood={mood} />;",
      "}",
    ],
    run: "npm test",
    ok: "✓ 42 tests passed",
  },
  {
    file: "solve.ts",
    code: [
      "async function solve(problem: Problem) {",
      "  const plan = await think(problem);",
      "  const code = write(plan);",
      "",
      "  // ship it only when it works",
      "  return test(code) ? deploy(code)",
      "                    : refactor(code);",
      "}",
    ],
    run: "git push origin main",
    ok: "✓ deployed to production 🚀",
  },
];

const KEYWORDS = new Set([
  "const", "let", "return", "export", "function", "async", "await",
  "import", "from", "default", "new", "if", "else",
]);

const COLORS = {
  text: "#d6deeb",
  kw: "#c792ea",
  str: "#addb67",
  num: "#f78c6c",
  com: "#637777",
  fn: "#82aaff",
  tag: "#ff6ab3",
  punct: "#89ddff",
};

// Tiny tokenizer: good enough for syntax colors on a few lines of JS/JSX.
function tokenize(line) {
  const out = [];
  const re = /(\/\/.*$)|("[^"]*"?)|(\b\d+(\.\d+)?\b)|(<\/?[A-Z][\w]*|\/>)|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
  let m;
  while ((m = re.exec(line))) {
    const [tok] = m;
    let color = COLORS.text;
    if (m[1]) color = COLORS.com;
    else if (m[2]) color = COLORS.str;
    else if (m[3]) color = COLORS.num;
    else if (m[5]) color = COLORS.tag;
    else if (m[6]) {
      if (KEYWORDS.has(tok)) color = COLORS.kw;
      else if (line[re.lastIndex] === "(") color = COLORS.fn;
    } else if (m[8] && /[{}()[\];,.=:?<>]/.test(tok)) color = COLORS.punct;
    out.push([tok, color]);
  }
  return out;
}

const W = 768;
const H = 500;
const PAD = 28;
const LINE_H = 30;
const SPINNER = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";

// timeline (seconds)
const CHARS_PER_SEC = 26;
const BUILD_TIME = 1.8;
const SUCCESS_TIME = 2.6;

export function CodePanel({ moodRef, ...props }) {
  const glowRef = useRef();
  const state = useRef({ snippet: 0, start: 0, lastKey: "" });

  const { ctx, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { ctx, texture };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  const tokenized = useMemo(
    () => SNIPPETS.map((s) => s.code.map(tokenize)),
    []
  );

  const draw = (snip, toks, typed, phase, t, cursorOn) => {
    ctx.clearRect(0, 0, W, H);

    // window body
    ctx.fillStyle = "rgba(9, 12, 28, 0.88)";
    roundRect(ctx, 0, 0, W, H, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(76, 201, 240, 0.85)";
    ctx.lineWidth = 3;
    roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 21);
    ctx.stroke();

    // title bar
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(3, 3, W - 6, 46);
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(30 + i * 24, 26, 7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = "500 20px Consolas, 'Courier New', monospace";
    ctx.fillStyle = "#9aa7c7";
    ctx.textAlign = "center";
    ctx.fillText(snip.file, W / 2, 33);
    ctx.textAlign = "left";

    // code
    ctx.font = "22px Consolas, 'Courier New', monospace";
    const charW = ctx.measureText("M").width;
    let remaining = typed;
    let cursorX = PAD + 44;
    let cursorY = 92;
    for (let li = 0; li < toks.length; li++) {
      const y = 92 + li * LINE_H;
      ctx.fillStyle = "#3b4a6b";
      ctx.fillText(String(li + 1).padStart(2, " "), PAD - 6, y);
      let x = PAD + 44;
      for (const [tok, color] of toks[li]) {
        if (remaining <= 0) break;
        const part = tok.slice(0, remaining);
        ctx.fillStyle = color;
        ctx.fillText(part, x, y);
        x += part.length * charW;
        remaining -= part.length;
      }
      cursorX = x;
      cursorY = y;
      if (remaining <= 0) break;
      remaining -= 1; // newline
    }

    // terminal strip
    const ty = H - 96;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(3, ty, W - 6, 93);
    ctx.strokeStyle = "rgba(76, 201, 240, 0.25)";
    ctx.beginPath();
    ctx.moveTo(3, ty);
    ctx.lineTo(W - 3, ty);
    ctx.stroke();
    ctx.font = "21px Consolas, 'Courier New', monospace";
    if (phase === "typing") {
      ctx.fillStyle = "#637777";
      ctx.fillText("~/portfolio  $", PAD, ty + 38);
      // blinking caret in the editor
      if (cursorOn) {
        ctx.fillStyle = "#4cc9f0";
        ctx.fillRect(cursorX + 2, cursorY - 20, 3, 26);
      }
    } else {
      ctx.fillStyle = "#c792ea";
      ctx.fillText("$ " + snip.run, PAD, ty + 38);
      if (phase === "building") {
        ctx.fillStyle = "#febc2e";
        ctx.fillText(
          SPINNER[Math.floor(t * 12) % SPINNER.length] + " running…",
          PAD,
          ty + 72
        );
      } else {
        ctx.fillStyle = "#28c840";
        ctx.fillText(snip.ok, PAD, ty + 72);
      }
    }
    texture.needsUpdate = true;
  };

  useFrame((frame, delta) => {
    const t = frame.clock.elapsedTime;
    const s = state.current;
    const snip = SNIPPETS[s.snippet];
    const toks = tokenized[s.snippet];
    const total = snip.code.join("\n").length;
    const typeTime = total / CHARS_PER_SEC;
    const local = t - s.start;

    let phase;
    let typed = total;
    if (local < typeTime) {
      phase = "typing";
      typed = Math.floor(local * CHARS_PER_SEC);
    } else if (local < typeTime + BUILD_TIME) {
      phase = "building";
    } else if (local < typeTime + BUILD_TIME + SUCCESS_TIME) {
      phase = "success";
    } else {
      s.snippet = (s.snippet + 1) % SNIPPETS.length;
      s.start = t;
      return;
    }

    if (moodRef.current.phase !== phase) {
      moodRef.current.phase = phase;
      moodRef.current.since = t;
    }

    const cursorOn = Math.floor(t * 2.5) % 2 === 0;
    const spin = phase === "building" ? Math.floor(t * 12) : 0;
    const key = `${s.snippet}|${typed}|${phase}|${cursorOn}|${spin}`;
    if (key !== s.lastKey) {
      s.lastKey = key;
      draw(snip, toks, typed, phase, t, cursorOn);
    }

    if (glowRef.current) {
      const pulse = phase === "success" ? 0.28 : phase === "building" ? 0.16 : 0.08;
      glowRef.current.opacity = THREE.MathUtils.damp(glowRef.current.opacity, pulse + Math.sin(t * 3) * 0.04, 4, delta);
    }
  });

  const aspect = W / H;
  const h = 1.7;
  return (
    <group {...props}>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[h * aspect + 0.12, h + 0.12]} />
        <meshBasicMaterial
          ref={glowRef}
          color="#4cc9f0"
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <planeGeometry args={[h * aspect, h]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* screen glow spilling onto the face */}
      <pointLight position={[0, 0, 0.8]} intensity={6} distance={6} color="#4cc9f0" />
    </group>
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default CodePanel;
