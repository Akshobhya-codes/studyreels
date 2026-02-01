import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const task_id = searchParams.get("task_id");

    if (!task_id) {
      return NextResponse.json({ error: "Missing task_id" }, { status: 400 });
    }

    const r = await fetch(
      `https://api.minimax.io/v1/query/video_generation?task_id=${task_id}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`,
        },
      }
    );

    const data = await r.json();
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
