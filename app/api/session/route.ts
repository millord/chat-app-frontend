import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { BACKEND_URL } from "@/lib/backend"

export async function POST() {
  const res = await fetch(`${BACKEND_URL}/chat/session`, { method: "POST" })
  const data: { sessionId: string } = await res.json()

  const cookieStore = await cookies()
  cookieStore.set("sessionId", data.sessionId, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
  })

  return NextResponse.json(data, { status: 201 })
}

export async function DELETE() {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get("sessionId")?.value

  if (sessionId) {
    await fetch(`${BACKEND_URL}/chat/${sessionId}`, { method: "DELETE" }).catch(
      () => {},
    )
    cookieStore.delete("sessionId")
  }

  return new NextResponse(null, { status: 204 })
}
