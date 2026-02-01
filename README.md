# StudyReels 🎓✨

**StudyReels** turns long, messy textbook pages into **narrated, evidence-backed study reels** that students can revise in under a minute.

Instead of rereading chapters, students get:
- exam-style Q&A
- spoken summaries
- examples, reasons, and memory hooks
- instant exportable revision notes

Built as a **solo project** for the MiniMax × B.E.L.L.E Hackathon.

---

## 🚀 What Problem Does This Solve?

Before exams, students:
- don’t reread full chapters
- struggle to identify what’s important
- forget concepts without examples

**StudyReels fixes this** by compressing content into a structured, narrated revision flow that mirrors how teachers explain concepts.

---

## ✨ Key Features

### 📄 Textbook → Revision Reel
Paste textbook pages or notes, click once, and get:
- **Exam-style Q&A**
- **Clear narrated summary**
- **Concept → Example → Why → Memory hook**

---

### 🎙️ AI Voice Narration (MiniMax Speech)
Important points are read out loud using **MiniMax’s ultra-human text-to-speech**, enabling:
- hands-free revision
- auditory learning
- teacher-like explanations

---

### 🔎 Evidence-Backed Answers
Every Q&A includes a **“Show evidence”** button that highlights the exact sentence from the original text.

This makes the system:
- trustworthy
- transparent
- suitable for real studying (not just AI output)

---

### 🎞️ Instant SlideShow Reel
A visual slideshow advances automatically:
- one concept at a time
- with examples and memory hooks
- optimized for ~60-second revision sessions

---

### 🎬 Bonus Cinematic Clip (Optional)
In the background, a short **5–6 second cinematic clip** is generated for:
- demos
- social sharing
- visual storytelling

(Revision works instantly even if the cinematic clip is still generating.)

---

### ⬇️ Export for Revision
Students can instantly export:
- **Plain-text revision notes**
- **Q/A flashcards** (ready for further study)

No downloads. One click. Copy to clipboard.

---

## 🧠 How It Works (High Level)

1. **Text extraction & reasoning** using **MiniMax M2.1**
2. **Narrated summaries** using **MiniMax Speech**
3. **Optional cinematic visuals** using **MiniMax Hailuo Video**
4. Frontend slideshow logic for instant, reliable revision

---

## 🛠️ Tech Stack

- **Next.js (App Router)**
- **TypeScript**
- **MiniMax AI APIs**
  - MiniMax M2.1 (text reasoning)
  - MiniMax Speech (TTS)
  - MiniMax Hailuo Video (cinematic visuals)
- Tailwind CSS

---

## ▶️ Running Locally

```bash
npm install
npm run dev
