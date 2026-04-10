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

  let res: Response
  try {
    res = await fetch(`${BACKEND_URL}/chat/${sessionId}/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json(
      { error: "Connection lost, please retry." },
      { status: 503 },
    )
  }

  if (res.status === 404 || res.status === 410) {
    cookieStore.delete("sessionId")
    return NextResponse.json({ sessionExpired: true }, { status: res.status })
  }

  if (res.status === 400) {
    return NextResponse.json(
      { error: "Message cannot be empty." },
      { status: 400 },
    )
  }

  if (!res.ok) {
    return NextResponse.json(
      { error: "Connection lost, please retry." },
      { status: res.status },
    )
  }

  const data: { reply: string; turnIndex: number } = await res.json()
  return NextResponse.json(data)
}
