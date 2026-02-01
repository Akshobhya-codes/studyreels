import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const file_id = searchParams.get("file_id");

    if (!file_id) {
      return NextResponse.json({ error: "Missing file_id" }, { status: 400 });
    }

    const r = await fetch(
      `https://api.minimax.io/v1/files/retrieve?file_id=${file_id}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`,
        },
      }
    );

    const data = await r.json();
    const download_url = data?.file?.download_url;

    if (!download_url) {
      return NextResponse.json({ error: "No download_url", raw: data }, { status: 500 });
    }

    return NextResponse.json({ download_url });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
