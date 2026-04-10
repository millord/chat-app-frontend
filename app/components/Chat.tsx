"use client"

import { startTransition, useEffect, useOptimistic, useRef, useState } from "react"
import { useRouter } from "next/navigation"

export interface Turn {
  role: "user" | "bot"
  text: string
  timestamp: string // ISO string
}

interface OptimisticTurn extends Turn {
  optimistic?: boolean
}

interface Props {
  initialTurns: Turn[]
  initialSessionId: string | null
}

function relativeTime(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (diff < 10) return "just now"
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return `${Math.floor(diff / 3600)}h ago`
}

export default function ChatBox({ initialTurns, initialSessionId }: Props) {
  const router = useRouter()
  const [turns, setTurns] = useState<Turn[]>(initialTurns)
  const [optimisticTurns, addOptimisticTurn] = useOptimistic<
    OptimisticTurn[],
    string
  >(turns, (state, newMessage) => [
    ...state,
    { role: "user", text: newMessage, timestamp: new Date().toISOString(), optimistic: true },
  ])

  const [sessionId, setSessionId] = useState<string | null>(initialSessionId)
  const [input, setInput] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingText, setStreamingText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [turnIndex, setTurnIndex] = useState<number>(
    Math.floor(initialTurns.length / 2),
  )
  const [sessionExpiredBanner, setSessionExpiredBanner] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Create session on first load if none exists
  useEffect(() => {
    if (!sessionId) {
      fetch("/api/session", { method: "POST" })
        .then((r) => r.json())
        .then((d: { sessionId: string }) => setSessionId(d.sessionId))
        .catch(() => setError("Could not start session."))
    }
  }, [sessionId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [optimisticTurns, isStreaming, streamingText])

  async function sendMessage() {
    const text = input.trim()
    if (!text || isStreaming) return

    setInput("")
    setError(null)
    setIsStreaming(true)
    setStreamingText("")
    startTransition(() => addOptimisticTurn(text))
    inputRef.current?.focus()

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      })

      // Non-SSE response means an error JSON was returned
      const contentType = res.headers.get("content-type") ?? ""
      if (!contentType.includes("text/event-stream")) {
        const data = await res.json()
        if (data.sessionExpired) {
          setSessionExpiredBanner(true)
          return
        }
        setError(data.error ?? "Unexpected error")
        return
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let fullReply = ""
      let finalTurnIndex = turnIndex

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr) continue
          try {
            const event = JSON.parse(jsonStr)
            if (event.token !== undefined) {
              fullReply += event.token
              setStreamingText(fullReply)
            } else if (event.done) {
              finalTurnIndex = event.turnIndex + 1
            } else if (event.error) {
              setError("LLM unavailable")
              return
            }
          } catch {
            // malformed SSE line — skip
          }
        }
      }

      const now = new Date().toISOString()
      setTurns((prev) => [
        ...prev,
        { role: "user", text, timestamp: now },
        { role: "bot", text: fullReply, timestamp: now },
      ])
      setTurnIndex(finalTurnIndex)
    } catch {
      setError("Connection lost, please retry.")
    } finally {
      setIsStreaming(false)
      setStreamingText("")
    }
  }

  async function handleSessionExpiry() {
    await fetch("/api/session", { method: "DELETE" }).catch(() => {})
    router.refresh()
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") sendMessage()
  }

  const canSend = input.trim() !== "" && !isStreaming && !!sessionId

  return (
    <div className="flex flex-col w-full max-w-lg h-150 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-700">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Chat
        </span>
        <span className="text-xs text-zinc-400">Turn {turnIndex}</span>
      </div>

      {/* Session expired banner */}
      {sessionExpiredBanner && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 px-4 py-2 text-sm text-amber-700 dark:text-amber-300">
          <span>Session expired.</span>
          <button
            onClick={handleSessionExpiry}
            className="ml-3 underline font-medium"
          >
            Start new session
          </button>
        </div>
      )}

      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {optimisticTurns.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div className={`flex flex-col max-w-[75%] ${m.role === "user" ? "items-end" : "items-start"}`}>
              <span
                className={`px-4 py-2 rounded-2xl wrap-break-word text-sm ${
                  m.role === "user"
                    ? "bg-blue-500 text-white"
                    : "bg-zinc-100 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                } ${m.optimistic ? "opacity-70" : ""}`}
              >
                {m.text}
              </span>
              <span className="text-[10px] text-zinc-400 mt-0.5 px-1">
                {relativeTime(m.timestamp)}
              </span>
            </div>
          </div>
        ))}

        {/* Live streaming bot bubble */}
        {isStreaming && (
          <div className="flex justify-start">
            <div className="flex flex-col max-w-[75%] items-start">
              <span className="px-4 py-2 rounded-2xl text-sm bg-zinc-100 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100">
                {streamingText}
                <span className="streaming-cursor" aria-hidden="true" />
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && <p className="px-4 pb-1 text-sm text-red-500">{error}</p>}

      {/* Input row */}
      <div className="flex gap-2 p-4 border-t border-zinc-200 dark:border-zinc-700">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message…"
          className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-600 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:text-white placeholder:text-zinc-400"
        />
        <button
          onClick={sendMessage}
          disabled={!canSend}
          className="px-4 py-2 rounded-xl bg-blue-500 text-white text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-600 transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  )
}
