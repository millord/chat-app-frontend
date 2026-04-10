import { cookies } from "next/headers"
import ChatBox from "./components/Chat"
import { BACKEND_URL } from "@/lib/backend"
import type { Turn } from "./components/Chat"

async function fetchHistory(sessionId: string): Promise<Turn[]> {
  try {
    const res = await fetch(`${BACKEND_URL}/chat/${sessionId}/history`, {
      cache: "no-store",
    })
    if (!res.ok) return []
    const data: { turns: Turn[] } = await res.json()
    return data.turns
  } catch {
    return []
  }
}

export default async function Home() {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get("sessionId")?.value ?? null

  const initialTurns = sessionId ? await fetchHistory(sessionId) : []

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <ChatBox initialTurns={initialTurns} initialSessionId={sessionId} />
    </div>
  )
}
