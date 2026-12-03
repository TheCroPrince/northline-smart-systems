"use client";

import { useInView, useReducedMotion } from "framer-motion";
import { Check, Pause, Play, RotateCcw, ScanLine, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import unknownScene from "@/public/images/operations/side-yard-unknown.webp";
import deliveryScene from "@/public/images/operations/side-yard-delivery.webp";

type PathId = "delivery" | "unknown";

const paths = {
  unknown: {
    label: "Unknown person",
    classification: "Unknown person",
    confidence: "87%",
    image: unknownScene,
    alt: "A hooded person beside a warmly lit house on a side-yard path at night",
    hour: "02",
    action: "Owner notified. Response ready.",
    reasoning: "No scheduled access. After-hours activity at the side entry.",
    context: "No access window found",
    result: "Alert delivered to owner",
  },
  delivery: {
    label: "Delivery",
    classification: "Delivery driver",
    confidence: "94%",
    image: deliveryScene,
    alt: "A delivery courier carrying a parcel beside the same house in daylight",
    hour: "14",
    action: "Logged. No alert sent.",
    reasoning: "Parcel detected. Matches the scheduled delivery window, 2–4pm.",
    context: "Delivery window matched",
    result: "Event saved to activity log",
  },
} as const;

const LOOP_MS = 14000;
const PHASE_AT = [500, 1700, 3100, 4700] as const;
const STEPS = ["Motion", "Classify", "Context", "Respond"] as const;

/** A shared playback clock keeps the camera treatment and event log in sync. */
export function OpsConsole() {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [motionRequested, setMotionRequested] = useState(false);
  const reduceMotion = mounted && prefersReducedMotion && !motionRequested;
  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { amount: 0.15 });
  const [pathId, setPathId] = useState<PathId>("unknown");
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [readyPath, setReadyPath] = useState<PathId | null>(null);
  const [imageError, setImageError] = useState(false);
  const [imageAttempt, setImageAttempt] = useState(0);

  const path = paths[pathId];
  const isWarm = pathId === "unknown";
  const ready = readyPath === pathId && !imageError;
  const playing = inView && pageVisible && ready && !paused && !reduceMotion;
  const clock = reduceMotion ? PHASE_AT[3] : elapsed;
  const phase = PHASE_AT.filter((at) => clock >= at).length - 1;
  const classified = phase >= 2;
  const decided = phase >= 3;
  const timestamp = path.hour + ":14:" + String(7 + Math.floor(clock / 1000)).padStart(2, "0");
  const toneText = isWarm ? "text-signal-warm" : "text-signal-ok";
  const toneBorder = isWarm ? "border-signal-warm/45" : "border-signal-ok/40";
  const toneBg = isWarm ? "bg-signal-warm/10" : "bg-signal-ok/10";
  const trackingColor = classified ? (isWarm ? "#d39a4e" : "#5cc08e") : "#5fd6bb";
  const status = !ready ? (imageError ? "Scene unavailable" : "Loading camera scene")
    : decided ? path.result : classified ? path.context
    : phase >= 1 ? "Analyzing person and access context" : phase >= 0 ? "Motion detected at side entry" : "Monitoring side entry";

  useEffect(() => {
    setMounted(true);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - previous;
      previous = now;
      setElapsed((value) => (value + delta) % LOOP_MS);
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing]);

  const replay = () => {
    setElapsed(0);
    setPaused(false);
  };

  const selectPath = (id: PathId) => {
    if (id !== pathId) {
      setReadyPath(null);
      setImageError(false);
      setPathId(id);
    }
    replay();
  };

  const events = [
    { title: "Motion detected", detail: "Side entry · person in restricted zone" },
    { title: classified ? path.classification : "Classifying person…", detail: classified ? path.confidence + " confidence · subject 01" : "Separating person from background motion" },
    { title: "Access checked", detail: path.context },
    { title: isWarm ? "Owner notified" : "Event logged", detail: isWarm ? "Event clip attached · response on standby" : "Scheduled arrival · no interruption needed" },
  ];

  return (
    <div ref={sectionRef} className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:gap-7">
      <div className="min-w-0 self-start overflow-hidden rounded-2xl border border-border bg-ink-1 shadow-[var(--shadow-2)]">
        <div className="relative aspect-[16/11] overflow-hidden bg-ink-0" role={imageError ? "group" : "img"} aria-label={"Illustrative side yard camera demo: " + path.alt.toLowerCase() + ". " + status + "."}>
          {/* Image and tracking coordinates share a transform so the box stays on the person. */}
          <div
            className="absolute inset-0"
            style={{
              transform: "scale(" + (reduceMotion ? 1 : 1 + Math.min(clock / 6000, 1) * 0.12) + ")",
              transformOrigin: "63% 53%",
              transition: reduceMotion ? "none" : "transform 100ms linear",
            }}
          >
            <Image
              key={pathId + "-" + imageAttempt}
              src={path.image}
              alt=""
              fill
              sizes="(max-width: 1023px) 100vw, 720px"
              placeholder="blur"
              className="object-cover"
              style={{ filter: "brightness(0.88) contrast(1.08) saturate(0.8)" }}
              onLoad={() => setReadyPath(pathId)}
              onError={() => setImageError(true)}
            />
            {ready && phase >= 0 && (
              <div
                aria-hidden
                className="absolute border transition-colors duration-300"
                style={{ left: "55.5%", top: "32%", width: "12%", height: "41%", color: trackingColor, borderColor: trackingColor, boxShadow: "0 0 18px " + trackingColor + "22" }}
              >
                {["-left-px -top-px border-l-2 border-t-2", "-right-px -top-px border-r-2 border-t-2", "-bottom-px -left-px border-b-2 border-l-2", "-bottom-px -right-px border-b-2 border-r-2"].map((corner) => (
                  <span key={corner} className={cn("absolute size-3 border-current", corner)} />
                ))}
                <span className="absolute -top-7 right-[-1px] whitespace-nowrap rounded-sm bg-black/80 px-2 py-1 font-mono text-[10px] sm:text-[11px]">
                  {classified ? path.classification.toUpperCase() + " · " + path.confidence : "PERSON 01 · TRACKING"}
                </span>
                {phase === 1 && (
                  <span className="absolute inset-x-0 h-px bg-accent-bright shadow-[0_0_10px_#5fd6bb]" style={{ top: Math.min((clock - PHASE_AT[1]) / (PHASE_AT[2] - PHASE_AT[1]), 1) * 100 + "%" }} />
                )}
                <span className="absolute -bottom-5 right-0 whitespace-nowrap bg-black/70 px-1 font-mono text-[9px] sm:text-[10px]">
                  {decided ? (isWarm ? "ACCESS UNVERIFIED" : "ACCESS MATCHED") : "SUBJECT 01"}
                </span>
              </div>
            )}
          </div>

          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,.62), transparent 22%, transparent 72%, rgba(0,0,0,.85)), radial-gradient(ellipse, transparent 45%, rgba(0,0,0,.28))" }} />
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.055]" style={{ backgroundImage: "repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 4px)" }} />

          <div aria-hidden className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-4 font-mono text-[10px] text-white/90 sm:text-xs">
            <span className="flex items-center gap-2"><span className={cn("size-1.5 rounded-full bg-[#e2685f]", playing && "motion-safe:animate-pulse")} /> REC <span className="ml-1 rounded border border-white/25 px-1.5 py-0.5 text-white/70">DEMO</span></span>
            <span>CAM 02 · SIDE YARD</span>
          </div>

          {ready && decided && (
            <div aria-hidden className={cn("absolute bottom-14 left-4 hidden items-center gap-2 rounded-md border bg-black/75 px-2.5 py-2 font-mono text-xs sm:flex", toneBorder, toneText)}>
              <ShieldCheck size={14} />
              {isWarm ? "Unverified access · owner alerted" : "Scheduled delivery · event logged"}
            </div>
          )}

          <div aria-hidden className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 font-mono text-[10px] text-white/85 sm:text-xs">
            <span>MAY 28 · {timestamp}</span>
            <span className="hidden sm:inline">{classified ? "SUBJECT LOCKED" : "PERIMETER ARMED"}</span>
          </div>

          {imageError && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-ink-0 p-6 text-center">
              <p className="text-sm text-text-mid">The demo scene could not load.</p>
              <button type="button" onClick={() => { setImageError(false); setReadyPath(null); setImageAttempt((value) => value + 1); }} className="rounded-md border border-border px-4 py-2 text-sm text-text-hi focus-visible:outline-2 focus-visible:outline-accent">Reload scene</button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-text-mid">
          <span className="flex items-center gap-2"><ScanLine size={14} className="text-accent-bright" aria-hidden /> {reduceMotion ? "Static preview" : paused ? "Playback paused" : "Demo playback · auto loop"}</span>
          <span className="font-mono tabular-nums">{String(Math.floor(clock / 1000)).padStart(2, "0")} / 14s</span>
        </div>
        <div aria-hidden className="h-0.5 bg-border-soft"><div className="h-full bg-accent-bright/70" style={{ width: clock / LOOP_MS * 100 + "%" }} /></div>
      </div>

      <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface/60 p-5 shadow-[var(--shadow-2)] sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-border-soft pb-3">
          <span className="font-mono text-xs text-text-mid">EVENT · BIRCH HOUSE</span>
          <span className={cn("flex items-center gap-1.5 font-mono text-xs", decided ? toneText : "text-text-mid")}><span className="size-1.5 rounded-full bg-current" aria-hidden /> {decided ? (isWarm ? "Attention required" : "Resolved") : "Monitoring"}</span>
        </div>

        <div className="flex-1 py-5">
          <p className="text-base text-text-hi">{phase >= 0 ? "Motion detected at the side entry." : "Watching the side entry."}</p>
          <div className={cn("mt-4 inline-flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 rounded-full border px-3 py-2", classified ? cn(toneBorder, toneBg) : "border-border-soft bg-ink-0/30")}>
            <span className={cn("text-sm font-medium", classified ? toneText : "text-text-mid")}>{classified ? path.classification : phase >= 1 ? "Classifying person…" : "Waiting for motion"}</span>
            {classified && <span className="font-mono text-xs text-text-mid">· {path.confidence} confidence</span>}
          </div>

          <ol className="my-5 space-y-4" aria-label="Event analysis">
            {events.map((event, index) => (
              <li key={STEPS[index]} className={cn("flex items-start gap-3", index > phase && "opacity-35")}>
                <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border", index <= phase ? cn(toneBorder, toneText) : "border-border-strong text-text-low")} aria-hidden>{index < phase || decided ? <Check size={11} /> : <span className="size-1 rounded-full bg-current" />}</span>
                <div className="min-w-0 flex-1"><p className="text-sm text-text-hi">{event.title}</p><p className="mt-0.5 text-xs leading-relaxed text-text-mid">{event.detail}</p></div>
                <span className="pt-0.5 font-mono text-[11px] tabular-nums text-text-low">+{(PHASE_AT[index] / 1000).toFixed(1)}s</span>
              </li>
            ))}
          </ol>

          <div className={cn("min-h-24 rounded-xl border p-4", decided ? cn(toneBorder, toneBg) : "border-border-soft bg-ink-0/20")}>
            <p className={cn("text-sm font-medium", decided ? toneText : "text-text-mid")}>{decided ? path.action : "Reviewing the event…"}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-text-mid">{decided ? path.reasoning : "Camera activity is checked against the property’s access schedule."}</p>
          </div>
        </div>

        <div className="space-y-4 border-t border-border-soft pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Event scenario" className="inline-flex rounded-full border border-border-soft bg-ink-0/25 p-0.5">
              {(["unknown", "delivery"] as const).map((id) => (
                <button key={id} type="button" aria-pressed={id === pathId} onClick={() => selectPath(id)} className={cn("min-h-10 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]", id === pathId ? "bg-accent/15 text-text-hi" : "text-text-mid hover:text-text-hi")}>
                  <span className="sr-only">Show scenario: </span>{paths[id].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={paused || reduceMotion ? "Play demo" : "Pause demo"} onClick={() => { if (reduceMotion) { setMotionRequested(true); replay(); } else { setPaused((value) => !value); } }} className="grid size-10 place-items-center rounded-full text-text-mid hover:bg-accent/10 hover:text-text-hi focus-visible:outline-2 focus-visible:outline-accent">{paused || reduceMotion ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}</button>
              <button type="button" onClick={replay} className="flex min-h-10 items-center gap-1.5 rounded-full px-2 text-xs text-text-mid hover:text-text-hi focus-visible:outline-2 focus-visible:outline-accent"><RotateCcw size={14} aria-hidden /> Replay</button>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-text-low">Illustrative demo. No live monitoring or notifications.</p>
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{status}</p>
    </div>
  );
}
