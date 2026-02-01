import { NextResponse } from "next/server";

export const runtime = "nodejs";

function hexToBase64(hex: string) {
  const bytes = Buffer.from(hex, "hex");
  return bytes.toString("base64");
}

export async function POST(req: Request) {
  try {
    const { text } = await req.json();

    if (!text || text.length < 10) {
      return NextResponse.json(
        { error: "Missing text" },
        { status: 400 }
      );
    }

    const response = await fetch("https://api.minimax.io/v1/t2a_v2", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "speech-2.8-turbo",
        text,
        stream: false,
        output_format: "hex",
        voice_setting: {
          voice_id: "English_expressive_narrator",
          speed: 1.0,
          vol: 1,
          pitch: 0,
        },
        audio_setting: {
          sample_rate: 32000,
          bitrate: 128000,
          format: "mp3",
          channel: 1,
        },
      }),
    });

    const data = await response.json();
    const hexAudio = data?.data?.audio;

    if (!hexAudio) {
      return NextResponse.json(
        { error: "No audio returned", raw: data },
        { status: 500 }
      );
    }

    const audioBase64 = hexToBase64(hexAudio);
    return NextResponse.json({ audioBase64 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Unknown error" },
      { status: 500 }
    );
  }
}
