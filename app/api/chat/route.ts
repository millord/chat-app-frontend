import { cookies } from "next/headers"
import { NextRequest, NextResponse } from "next/server"
import { BACKEND_URL } from "@/lib/backend"

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get("sessionId")?.value

  if (!sessionId) {
    return NextResponse.json({ sessionExpired: true }, { status: 401 })
  }

  const body: { message: string } = await req.json()

  let backendRes: Response
  try {
    backendRes = await fetch(`${BACKEND_URL}/chat/${sessionId}/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    })
  } catch {
    return NextResponse.json(
      { error: "Connection lost, please retry." },
      { status: 503 },
    )
  }

  if (backendRes.status === 404 || backendRes.status === 410) {
    cookieStore.delete("sessionId")
    return NextResponse.json({ sessionExpired: true }, { status: backendRes.status })
  }

  if (!backendRes.ok || !backendRes.body) {
    return NextResponse.json({ error: "LLM unavailable" }, { status: 502 })
  }

  // Pipe the ReadableStream directly — do not use NextResponse to avoid buffering
  return new Response(backendRes.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}
