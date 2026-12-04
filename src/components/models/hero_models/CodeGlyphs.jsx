import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/*
  Code symbols orbiting the avatar's head. They pulse when a build succeeds
  (read from `moodRef`).
*/

const GLYPHS = [
  ["</>", "#4cc9f0"],
  ["{ }", "#c792ea"],
  ["=>", "#addb67"],
  ["git", "#f78c6c"],
  ["( )", "#82aaff"],
  ["npm", "#ff6ab3"],
  ["&&", "#febc2e"],
  ["λ", "#4cc9f0"],
  ["[ ]", "#c792ea"],
];

function glyphTexture(text, color) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.font = "bold 72px Consolas, 'Courier New', monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = color;
  g.shadowBlur = 18;
  g.fillStyle = color;
  g.fillText(text, 128, 66);
  g.shadowBlur = 0;
  g.fillStyle = "#ffffff";
  g.globalAlpha = 0.55;
  g.fillText(text, 128, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function CodeGlyphs({ moodRef, radius = 3.0, ...props }) {
  const refs = useRef([]);

  const items = useMemo(
    () =>
      GLYPHS.map(([text, color], i) => ({
        texture: glyphTexture(text, color),
        angle: (i / GLYPHS.length) * Math.PI * 2,
        height: Math.sin(i * 2.1) * 0.9 + 0.4,
        speed: 0.18 + (i % 3) * 0.04,
        size: 0.55 + (i % 2) * 0.15,
      })),
    []
  );

  useEffect(() => () => items.forEach((it) => it.texture.dispose()), [items]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const mood = moodRef.current;
    const since = t - mood.since;
    const burst = mood.phase === "success" ? Math.max(0, 1 - since / 1.2) : 0;

    items.forEach((it, i) => {
      const s = refs.current[i];
      if (!s) return;
      const a = it.angle + t * it.speed;
      const r = radius + burst * 0.6;
      s.position.set(
        Math.cos(a) * r,
        it.height + Math.sin(t * 1.3 + i) * 0.15,
        Math.sin(a) * r * 0.6 - 0.3
      );
      const scale = it.size * (1 + burst * 0.5);
      s.scale.set(scale * 2, scale, 1);
      // fade glyphs that pass behind the head
      // fade glyphs behind the head, and keep the face itself clear
      const depth = THREE.MathUtils.clamp(0.35 + Math.sin(a) * 0.6, 0.12, 0.95);
      const faceClear = Math.sin(a) > 0 ? THREE.MathUtils.smoothstep(Math.abs(s.position.x), 1.3, 2.2) : 1;
      s.material.opacity = depth * faceClear;
    });
  });

  return (
    <group {...props}>
      {items.map((it, i) => (
        <sprite key={i} ref={(el) => (refs.current[i] = el)}>
          <spriteMaterial
            map={it.texture}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      ))}
    </group>
  );
}

export default CodeGlyphs;
