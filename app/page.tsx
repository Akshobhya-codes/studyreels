"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type ExtractResult = {
  title: string;
  bullets: string[];
  voiceover_script: string;
  visual_prompt: string;
};

type Phase =
  | "idle"
  | "extracting"
  | "narrating"
  | "ready"
  | "error"
  | "cinematic_starting"
  | "cinematic_waiting"
  | "cinematic_done";

export default function Home() {
  const [input, setInput] = useState(
    `Recursion is a programming technique where a function calls itself to solve smaller problems.
It always has a base case that stops the recursion and a recursive case that reduces the problem.
Recursion is commonly used in algorithms like tree traversal, divide and conquer, and backtracking.`
  );

  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("Ready.");
  const [debug, setDebug] = useState("");

  const [result, setResult] = useState<ExtractResult | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [openEvidence, setOpenEvidence] = useState<Record<number, boolean>>({});

  const [cinTaskId, setCinTaskId] = useState<string | null>(null);
  const [cinVideoUrl, setCinVideoUrl] = useState<string | null>(null);
  const [cinStatus, setCinStatus] = useState<string>("Not started");

  const [slideIdx, setSlideIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playTimer = useRef<number | null>(null);

  const [copyNoteStatus, setCopyNoteStatus] = useState<string | null>(null);
  const [copyFlashStatus, setCopyFlashStatus] = useState<string | null>(null);

  const canRun = useMemo(() => input.trim().length >= 20, [input]);

  useEffect(() => {
    return () => {
      if (playTimer.current) window.clearInterval(playTimer.current);
    };
  }, []);

  function stopSlideShow() {
    setIsPlaying(false);
    if (playTimer.current) window.clearInterval(playTimer.current);
    playTimer.current = null;
  }

  function playSlideShow() {
    if (!result) return;
    stopSlideShow();
    setIsPlaying(true);
    setSlideIdx(0);

    const n = Math.max(1, result.bullets.length);
    const msPerSlide = Math.max(2300, Math.floor(60000 / n));

    playTimer.current = window.setInterval(() => {
      setSlideIdx((prev) => {
        const next = prev + 1;
        if (next >= result.bullets.length) {
          stopSlideShow();
          return prev;
        }
        return next;
      });
    }, msPerSlide);
  }

  async function generate() {
    setPhase("extracting");
    setStatus("Extracting key ideas…");
    setDebug("");
    stopSlideShow();

    setResult(null);
    setAudioUrl(null);
    setOpenEvidence({});

    setCinTaskId(null);
    setCinVideoUrl(null);
    setCinStatus("Not started");

    const ex = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: input }),
    }).then((r) => r.json());

    if (ex?.error) {
      setPhase("error");
      setStatus("Extract failed.");
      setDebug(JSON.stringify(ex, null, 2));
      return;
    }

    setResult(ex);

    setPhase("narrating");
    setStatus("Generating narration…");

    const tts = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: ex.voiceover_script }),
    }).then((r) => r.json());

    if (tts?.error) {
      setPhase("error");
      setStatus("Narration failed.");
      setDebug(JSON.stringify(tts, null, 2));
      return;
    }

    if (tts?.audioBase64) {
      const audioBlob = base64ToBlob(tts.audioBase64, "audio/mpeg");
      setAudioUrl(URL.createObjectURL(audioBlob));
    }

    setPhase("ready");
    setStatus("SlideShow Reel ready ✅ (cinematic shot generating in background…)");

    startCinematicInBackground(ex.visual_prompt);
  }

  async function startCinematicInBackground(prompt: string) {
    try {
      setPhase("cinematic_starting");
      setCinStatus("Starting…");

      const v = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      }).then((r) => r.json());

      if (!v?.task_id) {
        setCinStatus("Failed to start.");
        setPhase("ready");
        return;
      }

      setCinTaskId(v.task_id);
      setPhase("cinematic_waiting");
      setCinStatus("Generating cinematic shot…");

      const fileId = await pollForVideoFileId(v.task_id, (s) => setCinStatus(s));
      if (!fileId) {
        setCinStatus("Timed out.");
        setPhase("ready");
        return;
      }

      const vf = await fetch(`/api/video-file?file_id=${fileId}`).then((r) => r.json());
      if (!vf?.download_url) {
        setCinStatus("Could not retrieve video.");
        setPhase("ready");
        return;
      }

      setCinVideoUrl(vf.download_url);
      setPhase("cinematic_done");
      setCinStatus("Cinematic shot ready ✅");
    } catch {
      setCinStatus("Cinematic error.");
      setPhase("ready");
    }
  }

  const progress = useMemo(() => {
    switch (phase) {
      case "extracting":
        return 30;
      case "narrating":
        return 70;
      case "ready":
        return 90;
      case "cinematic_waiting":
        return 95;
      case "cinematic_done":
        return 100;
      default:
        return 0;
    }
  }, [phase]);

  const currentBullet = result?.bullets?.[slideIdx] ?? "";
  const totalSlides = result?.bullets?.length ?? 0;

  /* --- export helper functions --- */

  function buildRevisionNotes(r: ExtractResult) {
    let out = `${r.title}\n\nKey points:\n`;
    r.bullets.forEach((b, i) => {
      out += `${i + 1}. ${b}\n   — Memory hook: ${hookFromBullet(b)}\n`;
    });
    out += `\nVoiceover:\n${r.voiceover_script}\n`;
    return out;
  }

  function buildFlashcards(r: ExtractResult) {
    let out = `Flashcards (Q/A)\n\n`;
    r.bullets.forEach((b, i) => {
      const q = questionFromBullet(b, r.title);
      const a = answerFromBullet(b);
      out += `Q${i + 1}: ${q}\nA${i + 1}: ${a}\n\n`;
    });
    return out;
  }

  async function copyRevisionNotes() {
    if (!result) return;
    const txt = buildRevisionNotes(result);
    try {
      await navigator.clipboard.writeText(txt);
      setCopyNoteStatus("Copied!");
      setTimeout(() => setCopyNoteStatus(null), 1800);
    } catch {
      fallbackCopyTextToClipboard(txt);
      setCopyNoteStatus("Copied!");
      setTimeout(() => setCopyNoteStatus(null), 1800);
    }
  }

  async function copyFlashcards() {
    if (!result) return;
    const txt = buildFlashcards(result);
    try {
      await navigator.clipboard.writeText(txt);
      setCopyFlashStatus("Copied!");
      setTimeout(() => setCopyFlashStatus(null), 1800);
    } catch {
      fallbackCopyTextToClipboard(txt);
      setCopyFlashStatus("Copied!");
      setTimeout(() => setCopyFlashStatus(null), 1800);
    }
  }

  return (
    <main className="min-h-screen px-6 py-10 bg-gradient-to-br from-fuchsia-100 via-sky-50 to-amber-50">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="space-y-3">
          <h1 className="text-5xl font-extrabold">
            Study<span className="text-gray-500">Reels</span>
          </h1>
          <p className="text-lg text-gray-700">
            Turn notes into narrated SlideShow Reels with evidence.
          </p>
          <div className="h-2 bg-white rounded-full overflow-hidden">
            <div className="h-full bg-black transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="text-sm text-gray-700">{status}</div>
        </header>

        <section className="bg-white rounded-2xl shadow p-6 space-y-4">
          <textarea
            className="w-full h-44 border rounded-xl p-4"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <div className="flex items-center gap-4 flex-wrap">
            <button
              onClick={generate}
              disabled={!canRun}
              className="bg-black text-white px-6 py-3 rounded-xl font-semibold"
            >
              Generate SlideShow Reel
            </button>

            <div className="ml-2 flex items-center gap-2 flex-wrap">
              <button
                onClick={copyRevisionNotes}
                disabled={!result}
                className={`px-4 py-2 rounded-lg border ${result ? "bg-white" : "opacity-60"}`}
                title="Copy title + bullets + memory hooks + voiceover"
              >
                ⬇️ Copy revision notes
              </button>

              <button
                onClick={copyFlashcards}
                disabled={!result}
                className={`px-4 py-2 rounded-lg border ${result ? "bg-white" : "opacity-60"}`}
                title="Copy Q/A flashcards"
              >
                ⬇️ Copy Q/A flashcards
              </button>

              {copyNoteStatus && <div className="text-sm text-green-600 ml-2">{copyNoteStatus}</div>}
              {copyFlashStatus && (
                <div className="text-sm text-green-600 ml-2">{copyFlashStatus}</div>
              )}
            </div>
          </div>
        </section>

        {phase === "error" && (
          <pre className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
            {debug}
          </pre>
        )}

        {result && (
          <section className="grid lg:grid-cols-2 gap-8">
            {/* LEFT: Q/A + evidence ONLY */}
            <div className="bg-white rounded-2xl shadow p-6 space-y-4">
              <h2 className="text-2xl font-bold">{result.title}</h2>

              <ul className="space-y-3">
                {result.bullets.map((b, i) => {
                  const open = !!openEvidence[i];
                  const ev = findBestEvidenceSentence(input, b);

                  const q = questionFromBullet(b, result.title);
                  const a = answerFromBullet(b);

                  return (
                    <li key={i} className="border rounded-xl p-3">
                      <div className="flex justify-between gap-4">
                        <div className="flex-1">
                          <div className="text-sm text-gray-600">
                            <span className="font-semibold">Q:</span> {q}
                          </div>
                          <div className="mt-1">
                            <span className="font-semibold">A:</span> {a}
                          </div>
                        </div>

                        <button
                          onClick={() => setOpenEvidence((p) => ({ ...p, [i]: !p[i] }))}
                          className="text-xs text-gray-600"
                        >
                          🔎 {open ? "hide" : "show"}
                        </button>
                      </div>

                      {open && (
                        <div className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                          {ev}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <p className="text-gray-700 whitespace-pre-wrap">{result.voiceover_script}</p>

              {audioUrl && <audio controls src={audioUrl} />}
            </div>

            {/* RIGHT: slideshow with Example/Why/Hook */}
            <div className="bg-white rounded-2xl shadow p-6 space-y-4">
              <h3 className="font-bold">SlideShow Reel</h3>
              <div className="border rounded-xl overflow-hidden">
                <div className="bg-black text-white p-3 flex justify-between items-center">
                  <span>
                    Slide {slideIdx + 1}/{totalSlides}
                  </span>
                  <div className="space-x-2">
                    <button onClick={isPlaying ? stopSlideShow : playSlideShow}>
                      {isPlaying ? "Pause" : "Play"}
                    </button>
                    <button
                      onClick={() => {
                        stopSlideShow();
                        setSlideIdx((s) => Math.max(0, s - 1));
                      }}
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => {
                        stopSlideShow();
                        setSlideIdx((s) => Math.min(totalSlides - 1, s + 1));
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>

                <div className="p-6 bg-gradient-to-br from-white via-sky-50 to-fuchsia-50">
                  <div className="text-xs uppercase tracking-widest text-gray-500">Concept</div>
                  <div className="mt-2 text-2xl font-extrabold leading-tight">{currentBullet}</div>

                  <div className="mt-6 grid grid-cols-3 gap-3">
                    <MiniCard title="Example" text={exampleFromBullet(currentBullet, input)} />
                    <MiniCard title="Why it matters" text={whyFromBullet(currentBullet)} />
                    <MiniCard title="Memory hook" text={hookFromBullet(currentBullet)} />
                  </div>

                  <div className="mt-6 h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full bg-black transition-all duration-300"
                      style={{
                        width: `${totalSlides ? ((slideIdx + 1) / totalSlides) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="text-sm text-gray-600">Cinematic status: {cinStatus}</div>

              {cinVideoUrl && <video controls src={cinVideoUrl} className="w-full rounded-xl" />}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function MiniCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white/80 p-3 shadow-sm">
      <div className="text-xs font-semibold text-gray-600">{title}</div>
      <div className="mt-1 text-sm text-gray-800 leading-snug">{text}</div>
    </div>
  );
}

/* helpers */

function base64ToBlob(base64: string, contentType: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: contentType });
}

function splitIntoSentences(t: string) {
  return t
    .split(/(?<=[.?!])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractKeywords(t: string) {
  return t
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 4);
}

function overlapScore(s: string, keys: string[]) {
  return keys.reduce((n, k) => n + (s.includes(k) ? 1 : 0), 0);
}

function findBestEvidenceSentence(source: string, bullet: string) {
  const sentences = splitIntoSentences(source);
  const keys = extractKeywords(bullet);
  let best = "";
  let score = -1;
  for (const s of sentences) {
    const sc = overlapScore(s.toLowerCase(), keys);
    if (sc > score) {
      score = sc;
      best = s;
    }
  }
  return best || sentences[0] || "";
}

/* Example/Why/Hook for slideshow ONLY */

function normalizeConcept(b: string) {
  return b.replace(/^Q:\s*/i, "").replace(/\s+/g, " ").trim();
}

function exampleFromBullet(bullet: string, sourceText: string) {
  const b = normalizeConcept(bullet).toLowerCase();
  const sentences = splitIntoSentences(sourceText).slice(0, 40).join(" ").toLowerCase();

  if (b.includes("diffusion") || b.includes("mix")) {
    if (sentences.includes("ink")) return "A drop of ink spreads through still water—diffusion in action.";
    if (sentences.includes("perfume") || sentences.includes("smell"))
      return "Perfume/incense smell spreads across a room by itself.";
    return "Ink spreading in water demonstrates diffusion.";
  }

  if (b.includes("temperature") || b.includes("hot") || b.includes("kinetic")) {
    return "Color spreads faster in hot water than in cold water.";
  }

  if (b.includes("space") || b.includes("between") || b.includes("dissolve")) {
    return "Sugar dissolves because it fits into spaces between water particles.";
  }

  if (b.includes("attract") || b.includes("force") || b.includes("cohesion") || b.includes("surface")) {
    return "Water surface stays together (surface tension) due to attraction between particles.";
  }

  if (b.includes("solid") || b.includes("rigid")) return "A book keeps shape because particles are tightly packed.";
  if (b.includes("liquid") || b.includes("flow"))
    return "Liquids take the container’s shape because particles can slide past each other.";
  if (b.includes("gas") || b.includes("compress")) return "Air compresses in a syringe because gas particles are far apart.";

  return "Think of a quick real-life observation from class or home.";
}

function whyFromBullet(bullet: string) {
  const b = normalizeConcept(bullet).toLowerCase();

  if (b.includes("definition") || b.includes("matter")) return "High-frequency definition question in exams.";
  if (b.includes("diffusion")) return "Often asked as ‘why does smell spread?’ reasoning.";
  if (b.includes("temperature") || b.includes("kinetic")) return "Common ‘effect of heating’ question.";
  if (b.includes("space")) return "Core idea for solutions/mixtures and dissolving.";
  if (b.includes("attract")) return "Explains solids vs liquids vs gases + surface tension.";

  return "Helps you answer ‘why/how’ questions instead of memorizing lines.";
}

function hookFromBullet(bullet: string) {
  const b = normalizeConcept(bullet).toLowerCase();

  if (b.includes("space")) return "“Particles have gaps.”";
  if (b.includes("move") || b.includes("kinetic")) return "“Warm = faster particles.”";
  if (b.includes("diffusion")) return "“Mixing happens on its own.”";
  if (b.includes("attract")) return "“Stickiness keeps matter together.”";
  if (b.includes("solid")) return "“Solids: packed + fixed.”";
  if (b.includes("liquid")) return "“Liquids: flow + fixed volume.”";
  if (b.includes("gas")) return "“Gases: far apart + compress.”";

  return "“Define → example → why.”";
}

/* Q/A flashcard helpers (also used on left cards) */

function questionFromBullet(b: string, title?: string) {
  const short = normalizeConcept(b).replace(/\.$/, "");
  const lower = short.toLowerCase();

  if (lower.includes("diffusion")) return "What is diffusion?";
  if (lower.includes("kinetic") || lower.includes("temperature")) return "How does temperature affect particle motion?";
  if (lower.includes("space") || lower.includes("between them")) return "What shows particles have space between them?";
  if (lower.includes("attract")) return "What proves particles attract each other?";

  if (short.length < 55) return `Explain: ${short}?`;
  return title ? `What does this mean in "${title}"?` : `Summarize this idea?`;
}

function answerFromBullet(b: string) {
  return normalizeConcept(b);
}

/* Clipboard fallback */

function fallbackCopyTextToClipboard(text: string) {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.top = "0";
  textArea.style.left = "0";
  textArea.style.position = "fixed";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    document.execCommand("copy");
  } catch {
    // ignore
  }
  document.body.removeChild(textArea);
}

async function pollForVideoFileId(taskId: string, setStatus: (s: string) => void) {
  const start = Date.now();
  while (Date.now() - start < 180000) {
    const res = await fetch(`/api/video-status?task_id=${taskId}`).then((r) => r.json());
    if (res?.file_id) return res.file_id;
    setStatus(`Generating…`);
    await new Promise((r) => setTimeout(r, 2500));
  }
  return null;
}
