"use client"

import { useEffect, useRef, useState } from "react"

interface Message {
  id: string
  role: "user" | "bot"
  text: string
}

interface ChatRequest {
  message: string
}

type ChatResponse = string

export default function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isTyping])

  async function sendMessage() {
    const text = input.trim()
    if (!text) return

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text },
    ])
    setInput("")
    setError(null)
    setIsTyping(true)
    inputRef.current?.focus()

    try {
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text } satisfies ChatRequest),
      })

      if (res.status === 400) {
        setError("Message cannot be empty.")
      } else if (!res.ok) {
        setError("Connection lost, please retry.")
      } else {
        const text: ChatResponse = await res.text()
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "bot", text },
        ])
      }
    } catch {
      setError("Connection lost, please retry.")
    } finally {
      setIsTyping(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") sendMessage()
  }

  const canSend = input.trim() !== "" && !isTyping

  return (
    <div className="flex flex-col w-full max-w-lg h-[600px] rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <span
              className={`px-4 py-2 rounded-2xl max-w-[75%] break-words text-sm ${
                m.role === "user"
                  ? "bg-blue-500 text-white"
                  : "bg-zinc-100 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
              }`}
            >
              {m.text}
            </span>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <span className="px-4 py-2 rounded-2xl bg-zinc-100 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-400 text-sm italic">
              Typing…
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <p className="px-4 pb-1 text-sm text-red-500">{error}</p>
      )}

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
