import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    if (!prompt || prompt.length < 10) {
      return NextResponse.json({ error: "Missing prompt" }, { status: 400 });
    }

    const r = await fetch("https://api.minimax.io/v1/video_generation", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "MiniMax-Hailuo-2.3",
        prompt,
        duration: 6,
        resolution: "1080P",
      }),
    });

    const data = await r.json();

    if (!data?.task_id) {
      return NextResponse.json({ error: "No task_id returned", raw: data }, { status: 500 });
    }

    return NextResponse.json({ task_id: data.task_id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
