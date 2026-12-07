import { useCallback, useEffect, useRef, useState } from "react";
import "./JourneyIntro.css";

/*
  "Aryan's Journey" – a tiny side-scroller shown on every page load.
  The player (a mini Aryan) runs from checkpoint to checkpoint through
  school, college, internships and his current role, collecting skill
  coins on the way. The last checkpoint is a portal into the portfolio.

  Controls: → / D / Space / Enter / tap = next, ← / A = back, Esc = skip.
*/

const RUN_MS = 1000;
const EXIT_MS = 700;

const JOURNEY = [
  {
    kind: "start",
    year: "PLAYER 1",
    title: "Aryan Kumar Mohapatra",
    role: "Software Engineer · Bhubaneswar, India",
    line: "Builds immersive 3D web experiences and production-ready apps. Let's walk through the journey.",
  },
  {
    year: "2018 – 2021",
    title: "Sainik School Bhubaneswar",
    role: "Class X & XII · Science with Computer",
    line: "Finished Class X and XII with Science and Computer Science.",
    logo: "/images/logos/ssb.png",
    stats: [["83%", "Class X"], ["83%", "Class XII"]],
    coins: ["Logic", "HTML"],
  },
  {
    year: "2021 – 2025",
    title: "GITA, Bhubaneswar",
    role: "B.Tech · Computer Science & Engineering",
    line: "B.Tech in Computer Science & Engineering, graduating with a 9.2 CGPA.",
    logo: "/images/logos/gita.png",
    stats: [["9.2", "CGPA"]],
    coins: ["C++", "Python"],
  },
  {
    year: "Jan 2024",
    title: "UTSAAH · GITA Tech Fest",
    role: "Tech Lead & Developer",
    line: "Built the fest website (registration, schedules, results, gallery) and led the student tech team.",
    logo: "/images/logo-utsaah.jpg",
    stats: [["800 → 1500", "event traffic"], ["5", "member team"]],
    coins: ["React", "Leadership"],
  },
  {
    year: "May 2024",
    title: "OCAC Software",
    role: "Software Engineer Intern",
    line: "Shipped UI for a Hotel Management System's booking and admin modules.",
    logo: "/images/logo-ocac.jpg",
    stats: [["12", "pages"], ["30+", "bugs fixed"]],
    coins: ["JavaScript", "CSS3"],
  },
  {
    year: "Jul 2024",
    title: "HashedBit Innovations",
    role: "Software Developer Intern",
    line: "Built hospital-portal pages, forms and filters on top of REST APIs.",
    logo: "/images/logo-hashedbit.jpg",
    stats: [["7", "pages shipped"], ["4+", "validation flows"]],
    coins: ["REST APIs", "Bootstrap"],
  },
  {
    year: "Jan 2025 – Now",
    title: "EvA · Evolutionary Algorithms",
    role: "Software Engineer",
    line: "Building 3D fenestration configurators with Three.js and TypeScript.",
    logo: "/images/logo-eva.jpg",
    stats: [["4500+", "clients"], ["3+", "3D modules"]],
    coins: ["Three.js", "TypeScript"],
  },
  {
    kind: "portal",
    year: "LEVEL COMPLETE",
    title: "You reached the portfolio!",
    role: "Projects · Experience · Skills · Contact",
    line: "Step through the portal to explore everything in 3D.",
    coins: ["Creativity", "3D"],
  },
];

const TOTAL_COINS = JOURNEY.reduce((n, s) => n + (s.coins?.length ?? 0), 0);

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const gapFor = (w) => Math.max(340, Math.min(w * 0.55, 760));

export default function JourneyIntro() {
  const [stage, setStage] = useState("play"); // play → exit → done
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [dir, setDir] = useState(1);
  const [collected, setCollected] = useState(() => new Set());
  const [gap, setGap] = useState(() => gapFor(typeof window === "undefined" ? 1200 : window.innerWidth));
  const busy = useRef(false);
  const timers = useRef([]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const onResize = () => setGap(gapFor(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const finish = useCallback(() => {
    setStage((s) => (s === "play" ? "exit" : s));
    timers.current.push(setTimeout(() => setStage("done"), EXIT_MS));
  }, []);

  const go = useCallback(
    (delta) => {
      if (busy.current) return;
      const next = step + delta;
      if (next < 0) return;
      if (next >= JOURNEY.length) {
        finish();
        return;
      }
      busy.current = true;
      setDir(delta);
      setRunning(true);
      setStep(next);
      if (delta > 0) {
        // coins on this stretch get picked up as the player runs past them
        JOURNEY[next].coins?.forEach((_, c, arr) =>
          later(
            () => setCollected((s) => new Set(s).add(`${next}-${c}`)),
            (RUN_MS * (c + 1)) / (arr.length + 1)
          )
        );
      }
      later(() => {
        setRunning(false);
        busy.current = false;
      }, reducedMotion() ? 50 : RUN_MS);
    },
    [step, finish]
  );

  // keyboard controls + scroll lock while the game is up
  useEffect(() => {
    if (stage === "done") return;
    const onKey = (e) => {
      if (e.key === "Escape") finish();
      else if (["ArrowRight", "d", "D", " ", "Enter"].includes(e.key)) {
        e.preventDefault();
        go(1);
      } else if (["ArrowLeft", "a", "A"].includes(e.key)) go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [stage, go, finish]);

  if (stage === "done") return null;

  const current = JOURNEY[step];
  const isPortal = current.kind === "portal";
  const showCard = !running;
  const xp = collected.size * 50 + step * 100;

  return (
    <div
      className={`jr ${stage === "exit" ? "jr--exit" : ""}`}
      role="dialog"
      aria-label="Aryan's journey – an interactive intro"
      onClick={(e) => {
        if (e.target.closest("button, a")) return;
        go(1);
      }}
    >
      {/* parallax backdrop */}
      <div className="jr__sky" aria-hidden="true">
        <div className="jr__stars" style={{ transform: `translateX(${-step * gap * 0.05}px)` }} />
        <div className="jr__moon" />
        <div className="jr__city jr__city--far" style={{ transform: `translateX(${-step * gap * 0.15}px)` }} />
        <div className="jr__city jr__city--near" style={{ transform: `translateX(${-step * gap * 0.35}px)` }} />
      </div>

      {/* HUD */}
      <header className="jr__hud">
        <div className="jr__brand">
          ARYAN<span>'S JOURNEY</span>
        </div>
        <ol className="jr__levels" aria-label="Progress">
          {JOURNEY.map((s, i) => (
            <li key={i} className={i < step ? "is-done" : i === step ? "is-here" : ""} title={s.title} />
          ))}
        </ol>
        <div className="jr__stats">
          <span>⭐ XP {String(xp).padStart(4, "0")}</span>
          <span>🪙 {collected.size}/{TOTAL_COINS}</span>
        </div>
      </header>

      {/* the world: ground, checkpoints, coins */}
      <div
        className="jr__world"
        style={{
          "--gap": `${gap}px`,
          transform: `translateX(${-step * gap}px)`,
          transitionDuration: reducedMotion() ? "0ms" : `${RUN_MS}ms`,
        }}
      >
        <div className="jr__ground" style={{ width: JOURNEY.length * gap + 2000 }} />
        {JOURNEY.map((s, i) => (
          <div key={i} className="jr__spot" style={{ left: `calc(var(--player-x) + ${i * gap}px)` }}>
            {s.kind === "portal" ? (
              <div className={`jr__portal ${step === i ? "is-active" : ""}`} aria-hidden="true">
                <span />
              </div>
            ) : s.kind === "start" ? (
              <div className="jr__sign" aria-hidden="true">START</div>
            ) : (
              <div className={`jr__flag ${step >= i ? "is-up" : ""}`} aria-hidden="true">
                <span className="jr__pole" />
                <span className="jr__cloth">{s.year.match(/\d{4}/)?.[0]}</span>
              </div>
            )}
            {s.coins?.map((c, k) => {
              const id = `${i}-${k}`;
              const offset = -gap + ((k + 1) * gap) / (s.coins.length + 1);
              return (
                <span
                  key={id}
                  className={`jr__coin ${collected.has(id) ? "is-got" : ""}`}
                  style={{ left: offset }}
                  aria-hidden="true"
                >
                  <b>{c}</b>
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* the player: mini Aryan */}
      <div
        className={`jr__player ${running ? "is-running" : "is-idle"} ${dir < 0 ? "is-back" : ""}`}
        aria-hidden="true"
      >
        <div className="jr__hair" />
        <div className="jr__head">
          <span className="jr__glasses" />
          <span className="jr__beard" />
        </div>
        <div className="jr__body">
          <span className="jr__stole" />
        </div>
        <div className="jr__legs">
          <span />
          <span />
        </div>
        <div className="jr__shadow" />
      </div>

      {/* milestone card */}
      <section
        key={step}
        className={`jr__card ${showCard ? "is-on" : ""} ${isPortal ? "jr__card--portal" : ""}`}
        aria-live="polite"
      >
        <p className="jr__year">{current.year}</p>
        <div className="jr__titleRow">
          {current.logo && <img src={current.logo} alt="" className="jr__logo" />}
          <div>
            <h2 className="jr__title">{current.title}</h2>
            <p className="jr__role">{current.role}</p>
          </div>
        </div>
        <p className="jr__line">{current.line}</p>
        {current.stats && (
          <ul className="jr__statRow">
            {current.stats.map(([v, l]) => (
              <li key={l}>
                <strong>{v}</strong>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        )}
        {isPortal ? (
          <>
            <p className="jr__score">
              Skills collected: {collected.size}/{TOTAL_COINS} · XP {xp}
            </p>
            <button type="button" className="jr__cta" onClick={finish} autoFocus>
              Enter portfolio →
            </button>
          </>
        ) : (
          <button type="button" className="jr__next" onClick={() => go(1)}>
            {step === 0 ? "Start journey ▶" : "Next ▶"}
          </button>
        )}
      </section>

      {/* controls */}
      <footer className="jr__footer">
        <p className="jr__hint">
          <kbd>→</kbd> / <kbd>Space</kbd> or tap to move · <kbd>←</kbd> back
        </p>
        <button type="button" className="jr__skip" onClick={finish}>
          Skip to portfolio <kbd>Esc</kbd>
        </button>
      </footer>
    </div>
  );
}
