import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/*
  Stylized animated-film character of Aryan (bust).
  Look (cute & simple): big glossy eyes with sparkles, button nose, rosy cheeks,
  curly black hair with faded sides, round glasses, short smooth beard,
  navy kurta with beaded placket and a cream paisley stole.

  Behaviour (software-engineer persona), driven by `moodRef.phase`
  which the floating CodePanel updates:
    typing   → glances at the code he is writing, soft smile, little head bob
    building → looks up, thinking, mouth pursed, brows up
    success  → looks at you, big grin, quick nod
  Moving the mouse anywhere on the page always wins: he watches the cursor.
*/

const UP = new THREE.Vector3(0, 1, 0);
const HEAD_SCALE = [0.95, 1.02, 0.95];

const makeRng = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/* ---------- textures ---------- */

function makeStoleTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const g = c.getContext("2d");
  const rnd = makeRng(7);
  g.fillStyle = "#efe5d3";
  g.fillRect(0, 0, 256, 1024);
  g.fillStyle = "#8c5a3c";
  g.fillRect(0, 0, 14, 1024);
  g.fillRect(242, 0, 14, 1024);
  g.fillStyle = "#c9a27a";
  g.fillRect(18, 0, 6, 1024);
  g.fillRect(232, 0, 6, 1024);
  const colors = ["#9b3d2e", "#7a4a2f", "#b5793f", "#5c6b3a", "#a0522d"];
  for (let row = 0, y = 30; y < 1024; y += 64, row++) {
    for (let x = 60; x < 220; x += 70) {
      g.save();
      g.translate(x + (row % 2) * 22, y);
      g.rotate(rnd() * Math.PI * 2);
      g.fillStyle = colors[Math.floor(rnd() * colors.length)];
      g.beginPath();
      g.moveTo(0, -18);
      g.bezierCurveTo(16, -10, 14, 12, 0, 14);
      g.bezierCurveTo(-12, 12, -12, -2, 0, -4);
      g.bezierCurveTo(6, -6, 4, -12, 0, -18);
      g.fill();
      g.fillStyle = "#efe5d3";
      g.beginPath();
      g.arc(1, 5, 4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#8c5a3c";
    for (let k = 0; k < 8; k++) g.fillRect(28 + rnd() * 200, y + rnd() * 60, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- geometry helpers ---------- */

function Segment({ from, to, radius, material }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const length = dir.length();
    return {
      length,
      quaternion: new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
      position: a.add(b).multiplyScalar(0.5),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.join(), to.join()]);
  return (
    <mesh position={position} quaternion={quaternion} material={material}>
      <capsuleGeometry args={[radius, length, 6, 16]} />
    </mesh>
  );
}

// Smooth tube through points with rounded ends (brows, mustache, lips)
function Tube({ points, radius, material }) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 32, radius, 10, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry} material={material} />
      {[points[0], points[points.length - 1]].map((p, i) => (
        <mesh key={i} position={p} material={material}>
          <sphereGeometry args={[radius, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
}

// Flat fabric strip following a list of points (stole hanging down the chest)
function Strip({ points, width, material }) {
  return points.slice(1).map((p, i) => {
    const a = new THREE.Vector3(...points[i]);
    const b = new THREE.Vector3(...p);
    const dir = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
    return (
      <mesh key={i} position={a.add(b).multiplyScalar(0.5)} quaternion={q} material={material}>
        <boxGeometry args={[width, dir.length() + 0.04, 0.05]} />
      </mesh>
    );
  });
}

// Scatter instances over a region of a scaled sphere (curls, beard fuzz)
function useScatter(count, seed, sample) {
  return useMemo(() => {
    const rnd = makeRng(seed);
    const list = [];
    for (let i = 0; i < count; i++) {
      const item = sample(rnd);
      if (item) list.push(item);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, seed]);
}

function Instances({ items, geometry, material }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((it, i) => {
      e.set(...it.rot);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(...it.pos), q, new THREE.Vector3(it.s, it.s, it.s));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} />;
}

// point on the scaled head sphere: theta from top, phi around (front = +z at phi=PI/2)
const onHead = (theta, phi, r) => [
  -Math.cos(phi) * Math.sin(theta) * r * HEAD_SCALE[0],
  Math.cos(theta) * r * HEAD_SCALE[1],
  Math.sin(phi) * Math.sin(theta) * r * HEAD_SCALE[2],
];

// chest ellipsoid surface (z for a given x, y) so stole & beads sit on it
const CHEST = { c: [0, -2.6, -0.1], r: [1.3, 1.2, 0.62] };
const chestZ = (x, y) => {
  const k = 1 - (x / CHEST.r[0]) ** 2 - ((y - CHEST.c[1]) / CHEST.r[1]) ** 2;
  return CHEST.c[2] + CHEST.r[2] * Math.sqrt(Math.max(k, 0));
};

/* ---------- pose constants ---------- */

const EYE_X = 0.34;
const EYE_Y = 0.0;
const EYE_Z = 0.79;
const EYE_R = 0.27;
const LID_OPEN = -0.25;
const LID_CLOSED = 1.18;

export function Avatar({ moodRef, panelGaze = [-1.12, 0.41], ...props }) {
  const { gl } = useThree();
  const headRef = useRef();
  const bodyRef = useRef();
  const eyeRefs = useRef([]);
  const lidRefs = useRef([]);
  const browRefs = useRef([]);
  const smileRef = useRef();
  const grinRef = useRef();
  const anim = useRef({
    smile: 0.4,
    brow: 0,
    gazeYaw: 0,
    gazePitch: 0,
    nextBlink: 2,
    blinkStart: -10,
  });
  const cursor = useRef({ yaw: 0, pitch: 0, last: -1e9 });

  /* materials */
  const m = useMemo(() => {
    const phys = (params) => new THREE.MeshPhysicalMaterial(params);
    return {
      skin: phys({
        color: "#b5734f",
        roughness: 0.48,
        sheen: 0.6,
        sheenColor: new THREE.Color("#ff9e7a"),
        sheenRoughness: 0.5,
        clearcoat: 0.12,
        clearcoatRoughness: 0.6,
      }),
      hair: phys({
        color: "#17100d",
        roughness: 0.9,
        sheen: 1,
        sheenColor: new THREE.Color("#5e4336"),
        sheenRoughness: 0.55,
      }),
      fade: phys({
        color: "#3a2b25",
        roughness: 1,
        sheen: 0.8,
        sheenColor: new THREE.Color("#5c463b"),
        sheenRoughness: 0.7,
      }),
      beard: phys({
        color: "#4a342b",
        roughness: 1,
        sheen: 0.9,
        sheenColor: new THREE.Color("#6b4f40"),
        sheenRoughness: 0.6,
      }),
      eyeWhite: phys({ color: "#fbf8f4", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
      iris: phys({ color: "#2b170d", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02 }),
      blush: new THREE.MeshBasicMaterial({
        color: "#ff7f86",
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      mustache: phys({ color: "#241915", roughness: 1, sheen: 0.8, sheenColor: new THREE.Color("#5e4336") }),
      tongue: phys({ color: "#d9636e", roughness: 0.4 }),
      highlight: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      lash: new THREE.MeshStandardMaterial({ color: "#120c0a", roughness: 0.8 }),
      mouth: new THREE.MeshStandardMaterial({ color: "#1a0806", roughness: 0.6 }),
      mouthInside: new THREE.MeshStandardMaterial({ color: "#2a0c0a", roughness: 0.8 }),
      frame: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.3, metalness: 0.8 }),
      lens: new THREE.MeshPhysicalMaterial({
        color: "#9db8ff",
        transparent: true,
        opacity: 0.16,
        roughness: 0.02,
        clearcoat: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      kurta: phys({
        color: "#1d2347",
        roughness: 0.85,
        sheen: 0.6,
        sheenColor: new THREE.Color("#5a6bb0"),
        sheenRoughness: 0.6,
      }),
      kurtaDark: phys({ color: "#121632", roughness: 0.85, sheen: 0.4, sheenColor: new THREE.Color("#3a4580") }),
      bead: new THREE.MeshStandardMaterial({ color: "#d4d4e2", roughness: 0.2, metalness: 0.8 }),
      stole: phys({
        map: makeStoleTexture(),
        roughness: 0.9,
        sheen: 0.6,
        sheenColor: new THREE.Color("#fff3df"),
      }),
    };
  }, []);

  useEffect(
    () => () =>
      Object.values(m).forEach((mat) => {
        mat.map?.dispose();
        mat.dispose();
      }),
    [m]
  );

  /* shared geometries for instancing */
  const curlGeo = useMemo(() => new THREE.TorusGeometry(0.1, 0.062, 8, 16, Math.PI * 1.8), []);
  useEffect(() => () => curlGeo.dispose(), [curlGeo]);

  /* big curly top: denser and taller on the crown, curls tumbling onto the forehead */
  const curls = useScatter(520, 11, (rnd) => {
    const phi = rnd() * Math.PI * 2;
    const front = Math.max(0, Math.sin(phi)); // 1 at the front, 0 at sides/back
    const thetaMax = (0.47 - 0.15 * front) * Math.PI;
    const theta = Math.sqrt(rnd()) * thetaMax;
    const volume = 1.04 + 0.32 * Math.cos(theta) ** 2 + rnd() * 0.08;
    const [x, y, z] = onHead(theta, phi, volume);
    return {
      pos: [x, y + 0.08, z + 0.04],
      rot: [rnd() * Math.PI * 2, rnd() * Math.PI * 2, rnd() * Math.PI * 2],
      s: 0.85 + rnd() * 0.6,
    };
  });
  const fringe = useScatter(26, 5, (rnd) => {
    const phi = Math.PI / 2 + (rnd() - 0.5) * 1.9;
    const theta = (0.3 + rnd() * 0.07) * Math.PI;
    const [x, y, z] = onHead(theta, phi, 1.08 + rnd() * 0.05);
    return {
      pos: [x, y, z],
      rot: [rnd() * Math.PI * 2, rnd() * Math.PI * 2, rnd() * Math.PI * 2],
      s: 0.7 + rnd() * 0.5,
    };
  });

  /* beadwork along the kurta placket */
  const beads = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const y = -1.62 - i * 0.06;
      [0.1, -0.1].forEach((x) => pts.push([x, y, chestZ(x, y) + 0.015]));
    }
    return pts;
  }, []);

  const stolePoints = (x) =>
    [-1.55, -1.9, -2.3, -2.8, -3.4, -4.1, -5.2].map((y) => [x, y, chestZ(x, y) + 0.07]);

  /* the head follows the cursor anywhere on the page */
  useEffect(() => {
    const onMove = (e) => {
      const r = gl.domElement.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
      const dy = (e.clientY - (r.top + r.height * 0.45)) / (window.innerHeight / 2);
      cursor.current.yaw = THREE.MathUtils.clamp(dx, -1, 1) * 0.9;
      cursor.current.pitch = THREE.MathUtils.clamp(dy, -1, 1) * 0.5;
      cursor.current.last = performance.now();
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [gl]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const a = anim.current;
    const mood = moodRef?.current ?? { phase: "typing", since: 0 };
    const since = t - mood.since;
    const watching = performance.now() - cursor.current.last < 2200;

    /* where to look */
    let gYaw = 0;
    let gPitch = 0;
    let smile = 0.4;
    let brow = 0;
    if (watching) {
      gYaw = cursor.current.yaw;
      gPitch = cursor.current.pitch;
      smile = mood.phase === "success" ? 1 : 0.62;
      brow = 0.02;
    } else if (mood.phase === "typing") {
      // mostly on the code, with a glance at the viewer now and then
      const glance = Math.sin(t * 0.55) > 0.82;
      gYaw = glance ? 0 : panelGaze[0];
      gPitch = glance ? 0 : panelGaze[1];
      smile = glance ? 0.6 : 0.35;
    } else if (mood.phase === "building") {
      gYaw = 0.3 + Math.sin(t * 2.2) * 0.08;
      gPitch = -0.38;
      smile = 0.05;
      brow = 0.05;
    } else {
      smile = 1;
      brow = 0.07;
    }

    const k = watching ? 6 : 3.5;
    a.gazeYaw = THREE.MathUtils.damp(a.gazeYaw, gYaw, k, delta);
    a.gazePitch = THREE.MathUtils.damp(a.gazePitch, gPitch, k, delta);
    a.smile = THREE.MathUtils.damp(a.smile, smile, 5, delta);
    a.brow = THREE.MathUtils.damp(a.brow, brow, 6, delta);

    // split the gaze between head and eyes
    const headYaw = THREE.MathUtils.clamp(a.gazeYaw * 0.4, -0.45, 0.45);
    const headPitch = THREE.MathUtils.clamp(a.gazePitch * 0.6, -0.35, 0.35);
    const eyeYaw = THREE.MathUtils.clamp(a.gazeYaw - headYaw, -0.45, 0.45);
    const eyePitch = THREE.MathUtils.clamp(a.gazePitch - headPitch, -0.3, 0.3);

    let nod = 0;
    if (mood.phase === "success" && since < 1) nod = Math.sin(since * 13) * 0.09 * (1 - since);
    const typingBob = mood.phase === "typing" && !watching ? Math.sin(t * 9) * 0.008 : 0;

    if (headRef.current) {
      headRef.current.rotation.set(
        headPitch + nod + typingBob,
        headYaw,
        Math.sin(t * 0.6) * 0.03 + (mood.phase === "building" ? 0.08 : 0)
      );
    }
    eyeRefs.current.forEach((e) => e && e.rotation.set(eyePitch, eyeYaw, 0));

    /* blinking (with the odd double blink) */
    if (t > a.nextBlink) {
      a.blinkStart = t;
      a.nextBlink = t + 2.2 + Math.random() * 3 + (Math.random() < 0.2 ? -1.9 : 0);
    }
    const bt = (t - a.blinkStart) / 0.16;
    const closed = bt < 1 ? Math.sin(bt * Math.PI) : 0;
    const lidBase = LID_OPEN + eyePitch * 0.3 - a.brow * 0.6; // lids follow the gaze a little
    lidRefs.current.forEach(
      (l) => l && (l.rotation.x = THREE.MathUtils.lerp(lidBase, LID_CLOSED, closed))
    );

    browRefs.current.forEach((b, i) => {
      if (!b) return;
      b.position.y = a.brow;
      b.rotation.z = (i === 0 ? -1 : 1) * a.brow * 0.8;
    });

    if (smileRef.current) {
      smileRef.current.scale.set(0.85 + a.smile * 0.3, 0.25 + a.smile * 1.1, 1);
    }
    if (grinRef.current) {
      const open = THREE.MathUtils.clamp((a.smile - 0.7) / 0.3, 0, 1);
      grinRef.current.scale.set(1, Math.max(open, 0.001), 1);
      grinRef.current.visible = open > 0.02;
    }

    if (bodyRef.current) {
      bodyRef.current.scale.y = 1 + Math.sin(t * 1.5) * 0.008; // breathing
      bodyRef.current.rotation.z =
        mood.phase === "typing" && !watching ? Math.sin(t * 10) * 0.006 : 0;
    }
  });

  return (
    <group {...props}>
      {/* ================= body ================= */}
      <group ref={bodyRef} position={[0, -1.4, 0]}>
        <group position={[0, 1.65, 0]}>
          {/* neck */}
          <mesh position={[0, -1.12, -0.05]} material={m.skin}>
            <cylinderGeometry args={[0.4, 0.44, 0.8, 24]} />
          </mesh>
          {/* shoulders + chest */}
          <group scale={[1, 1, 0.7]}>
            <Segment from={[-1.05, -1.95, -0.12]} to={[1.05, -1.95, -0.12]} radius={0.5} material={m.kurta} />
          </group>
          <mesh position={CHEST.c} scale={CHEST.r} material={m.kurta}>
            <sphereGeometry args={[1, 48, 32]} />
          </mesh>
          {/* upper arms */}
          <Segment from={[1.12, -2.0, -0.15]} to={[1.5, -5.4, -0.2]} radius={0.44} material={m.kurta} />
          <Segment from={[-1.12, -2.0, -0.15]} to={[-1.5, -5.4, -0.2]} radius={0.44} material={m.kurta} />
          <mesh position={[0, -4.2, -0.1]} scale={[1, 1, 0.48]} material={m.kurta}>
            <cylinderGeometry args={[1.28, 1.38, 3.2, 40]} />
          </mesh>

          {/* band collar */}
          <mesh position={[0, -1.4, -0.03]} material={m.kurtaDark}>
            <cylinderGeometry args={[0.47, 0.49, 0.2, 32, 1, true]} />
          </mesh>
          {/* buttons + beadwork */}
          {[-1.7, -1.92, -2.14].map((y) => (
            <mesh key={y} position={[0, y, chestZ(0, y) + 0.02]} material={m.lash}>
              <sphereGeometry args={[0.035, 10, 8]} />
            </mesh>
          ))}
          {beads.map((p, i) => (
            <mesh key={i} position={p} material={m.bead}>
              <sphereGeometry args={[0.017, 6, 6]} />
            </mesh>
          ))}

          {/* stole around the neck and down the front */}
          <mesh position={[0, -1.5, 0.02]} rotation={[Math.PI / 2 + 0.22, 0, 0]} scale={[1.12, 1, 0.5]} material={m.stole}>
            <torusGeometry args={[0.66, 0.16, 16, 48]} />
          </mesh>
          <Strip points={stolePoints(0.48)} width={0.44} material={m.stole} />
          <Strip points={stolePoints(-0.48)} width={0.44} material={m.stole} />
        </group>
      </group>

      {/* ================= head ================= */}
      <group ref={headRef} position={[0, -0.85, 0]}>
        <group position={[0, 0.85, 0]}>
          <mesh scale={HEAD_SCALE} material={m.skin}>
            <sphereGeometry args={[1, 64, 48]} />
          </mesh>

          {/* ears */}
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.92, -0.06, -0.02]}>
              <mesh scale={[0.38, 0.85, 0.62]} material={m.skin}>
                <sphereGeometry args={[0.22, 20, 16]} />
              </mesh>
            </group>
          ))}

          {/* nose */}
          <mesh position={[0, -0.17, 0.95]} scale={[1.15, 0.9, 1]} material={m.skin}>
            <sphereGeometry args={[0.11, 24, 16]} />
          </mesh>

          {/* rosy cheeks */}
          {[1, -1].map((s) => (
            <mesh key={s} position={[s * 0.55, -0.3, 0.75]} rotation={[0.25, s * 0.62, 0]} scale={[1.3, 0.8, 1]} material={m.blush}>
              <circleGeometry args={[0.13, 32]} />
            </mesh>
          ))}

          {/* ---- hair ---- */}
          <mesh position={[0, 0.62, -0.05]} scale={[0.98, 0.56, 0.98]} material={m.hair}>
            <sphereGeometry args={[1, 40, 24]} />
          </mesh>
          <mesh scale={HEAD_SCALE} material={m.fade}>
            <sphereGeometry args={[1.012, 48, 32, Math.PI / 2 + 1.2, Math.PI * 2 - 2.4, 0, Math.PI * 0.48]} />
          </mesh>
          <Instances items={curls} geometry={curlGeo} material={m.hair} />
          <Instances items={fringe} geometry={curlGeo} material={m.hair} />

          {/* ---- beard + mustache ---- */}
          <mesh scale={HEAD_SCALE} material={m.beard}>
            <sphereGeometry args={[1.02, 48, 32, Math.PI / 2 - 1.75, 3.5, Math.PI * 0.68, Math.PI * 0.32]} />
          </mesh>
          <Tube
            points={[[-0.18, -0.44, 0.89], [-0.07, -0.4, 0.935], [0, -0.41, 0.945], [0.07, -0.4, 0.935], [0.18, -0.44, 0.89]]}
            radius={0.03}
            material={m.mustache}
          />

          {/* ---- mouth: smile line that deepens, opens into a grin on success ---- */}
          <group position={[0, -0.64, 0.87]} scale={0.9}>
            <group ref={smileRef}>
              <Tube
                points={[[-0.26, 0.1, -0.06], [-0.13, 0.0, -0.01], [0, -0.025, 0.005], [0.13, 0.0, -0.01], [0.26, 0.1, -0.06]]}
                radius={0.026}
                material={m.mouth}
              />
            </group>
            <group ref={grinRef}>
              <mesh position={[0, -0.06, -0.02]} scale={[1.55, 0.6, 0.45]} material={m.mouthInside}>
                <sphereGeometry args={[0.12, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              </mesh>
              <mesh position={[0, -0.09, 0.0]} scale={[1.3, 0.55, 0.5]} material={m.tongue}>
                <sphereGeometry args={[0.06, 16, 12]} />
              </mesh>
            </group>
          </group>

          {/* ---- eyes ---- */}
          {[1, -1].map((s, i) => (
            <group key={s} position={[s * EYE_X, EYE_Y, EYE_Z]}>
              <group ref={(el) => (eyeRefs.current[i] = el)}>
                <mesh material={m.eyeWhite}>
                  <sphereGeometry args={[EYE_R, 32, 24]} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={m.iris}>
                  <sphereGeometry args={[EYE_R + 0.003, 32, 10, 0, Math.PI * 2, 0, 0.74]} />
                </mesh>
              </group>
              {/* sparkles stay put while the eye moves */}
              <mesh position={[0.07, 0.07, EYE_R + 0.005]} material={m.highlight}>
                <sphereGeometry args={[0.048, 16, 12]} />
              </mesh>
              <mesh position={[-0.06, -0.07, EYE_R + 0.003]} material={m.highlight}>
                <sphereGeometry args={[0.022, 10, 8]} />
              </mesh>
              {/* upper lid with lash line */}
              <group ref={(el) => (lidRefs.current[i] = el)} rotation={[LID_OPEN, 0, 0]}>
                <mesh material={m.skin}>
                  <sphereGeometry args={[EYE_R + 0.018, 32, 16, 0, Math.PI * 2, 0, 0.92]} />
                </mesh>
              </group>
            </group>
          ))}

          {/* ---- eyebrows (soft, thin) ---- */}
          {[1, -1].map((s, i) => (
            <group key={s} ref={(el) => (browRefs.current[i] = el)}>
              <Tube
                points={[[s * 0.2, 0.42, 0.9], [s * 0.35, 0.46, 0.86], [s * 0.5, 0.43, 0.77]]}
                radius={0.036}
                material={m.hair}
              />
            </group>
          ))}

          {/* ---- glasses: thin dark frame, blue-cut lenses ---- */}
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.36, 0.0, 1.13]} rotation={[0, s * 0.14, 0]}>
              <group scale={[1.08, 0.86, 1]}>
                <mesh material={m.frame}>
                  <torusGeometry args={[0.29, 0.016, 8, 48]} />
                </mesh>
                <mesh material={m.lens}>
                  <circleGeometry args={[0.29, 40]} />
                </mesh>
              </group>
            </group>
          ))}
          <Segment from={[-0.06, 0.06, 1.15]} to={[0.06, 0.06, 1.15]} radius={0.016} material={m.frame} />
          <Segment from={[0.67, 0.06, 1.08]} to={[0.9, 0.05, 0.05]} radius={0.015} material={m.frame} />
          <Segment from={[-0.67, 0.06, 1.08]} to={[-0.9, 0.05, 0.05]} radius={0.015} material={m.frame} />
        </group>
      </group>
    </group>
  );
}

export default Avatar;
