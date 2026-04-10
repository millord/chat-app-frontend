import "@testing-library/jest-dom"
import React from "react"
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react"
import ChatBox, { Turn } from "./Chat"

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}))

const mockFetch = global.fetch as jest.Mock

const botTurn: Turn = { role: "bot", text: "Hello!", timestamp: new Date().toISOString() }
const userTurn: Turn = { role: "user", text: "Hi", timestamp: new Date().toISOString() }

/** Build a fake fetch response that looks like a JSON reply */
function jsonResponse(body: object, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (_: string) => "application/json" },
    json: () => Promise.resolve(body),
    body: null,
  }
}

/** Build a fake fetch response that looks like an SSE stream */
function sseResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }
      controller.close()
    },
  })
  return {
    ok: true,
    status: 200,
    headers: { get: (_: string) => "text/event-stream" },
    body: stream,
  }
}

describe("ChatBox", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("renders initialTurns", () => {
    render(<ChatBox initialTurns={[userTurn, botTurn]} initialSessionId="sid" />)
    expect(screen.getByText("Hi")).toBeInTheDocument()
    expect(screen.getByText("Hello!")).toBeInTheDocument()
  })

  it("clears input and calls /api/chat when Send is clicked", async () => {
    mockFetch.mockImplementation(() => new Promise(() => {})) // hang

    render(<ChatBox initialTurns={[]} initialSessionId="sid" />)
    const input = screen.getByPlaceholderText("Type a message…")
    fireEvent.change(input, { target: { value: "hello there" } })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send/i }))
    })

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ message: "hello there" }),
      }),
    )
    expect(input).toHaveValue("")
  })

  it("shows error message on fetch error response", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ error: "Something failed" }))

    render(<ChatBox initialTurns={[]} initialSessionId="sid" />)
    const input = screen.getByPlaceholderText("Type a message…")
    fireEvent.change(input, { target: { value: "hello" } })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send/i }))
    })

    await waitFor(() => {
      expect(screen.getByText("Something failed")).toBeInTheDocument()
    })
  })

  it("shows session expired banner on sessionExpired response", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ sessionExpired: true }))

    render(<ChatBox initialTurns={[]} initialSessionId="sid" />)
    const input = screen.getByPlaceholderText("Type a message…")
    fireEvent.change(input, { target: { value: "hello" } })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send/i }))
    })

    await waitFor(() => {
      expect(screen.getByText("Session expired.")).toBeInTheDocument()
    })
  })

  it("renders committed bot reply after stream completes", async () => {
    mockFetch.mockResolvedValue(
      sseResponse([
        'data: {"token":"Hello"}\n\n',
        'data: {"token":" world"}\n\n',
        'data: {"done":true,"turnIndex":0}\n\n',
      ]),
    )

    render(<ChatBox initialTurns={[]} initialSessionId="sid" />)
    const input = screen.getByPlaceholderText("Type a message…")
    fireEvent.change(input, { target: { value: "hi" } })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send/i }))
    })

    await waitFor(() => {
      expect(screen.getByText("Hello world")).toBeInTheDocument()
    })
  })
})
