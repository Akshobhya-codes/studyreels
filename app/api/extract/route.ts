import { NextResponse } from "next/server";

export const runtime = "nodejs";

function pick(regex: RegExp, text: string): string {
  const m = text.match(regex);
  return m ? m[1].trim() : "";
}

export async function POST(req: Request) {
  try {
    const { text } = await req.json();

    if (!text || text.length < 20) {
      return NextResponse.json({ error: "Text too short" }, { status: 400 });
    }

    const prompt = `
You are StudyReels, an expert learning designer and storyboard artist.

Return your answer in the EXACT format below.
Do NOT use JSON. Do NOT use markdown.

TITLE:
<one-line title>

BULLETS:
- 6 to 10 bullets, exam-worthy, no fluff

VOICEOVER:
<45–60 second spoken narration, simple and memorable>

VISUAL:
Write ONE cinematic video prompt for a 6-second clip that is EDUCATIONAL, not abstract.
Rules:
- No floating particles, no random cubes.
- Must show the concept with a concrete metaphor that teaches.
- No on-screen text.
- Use a SINGLE scene with a clear "teaching moment".

If content is about recursion, ALWAYS use this scene:
Scene: a neat vertical "stack of tiles" builds one tile per call (stack frames), then at the base case the stack unwinds smoothly, collapsing back down in reverse order.
Camera: close-up, slight tilt, smooth dolly in, then dolly out on unwind.
Objects: colored tiles; base tile glows briefly at base case; unwind is satisfying and clear.
Style: clean 3D motion graphics, crisp lighting, subtle grid floor, high clarity.

CONTENT:
${text}
`;

    const response = await fetch("https://api.minimax.io/anthropic/v1/messages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "MiniMax-M2.1",
        max_tokens: 900,
        messages: [{ role: "user", content: [{ type: "text", text: prompt }] }],
      }),
    });

    const data = await response.json();

    let modelText = "";
    if (Array.isArray(data?.content)) {
      for (const block of data.content) {
        if (typeof block?.text === "string") {
          modelText = block.text;
          break;
        }
      }
    }

    if (!modelText) {
      return NextResponse.json({ error: "No model text returned", raw: data }, { status: 500 });
    }

    const title = pick(/TITLE:\s*([\s\S]*?)\nBULLETS:/i, modelText);
    const bulletsBlock = pick(/BULLETS:\s*([\s\S]*?)\nVOICEOVER:/i, modelText);
    const bullets = bulletsBlock
      .split("\n")
      .map((b) => b.replace(/^-\s*/, "").trim())
      .filter(Boolean);

    const voiceover = pick(/VOICEOVER:\s*([\s\S]*?)\nVISUAL:/i, modelText);
    const visual = pick(/VISUAL:\s*([\s\S]*)$/i, modelText);

    return NextResponse.json({
      title: title || "Study Reel",
      bullets: bullets.length ? bullets : ["Key idea extracted"],
      voiceover_script: voiceover || "",
      visual_prompt: visual || "",
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Unknown error" }, { status: 500 });
  }
}
