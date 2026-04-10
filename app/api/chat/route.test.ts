/**
 * @jest-environment node
 */
import "@testing-library/jest-dom"
import { POST } from "./route"
import { NextRequest } from "next/server"

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}))

jest.mock("@/lib/backend", () => ({ BACKEND_URL: "http://mock-backend" }))

// Cookie store is configured per-test via requireMock
const mockCookieStore = {
  get: jest.fn(),
  delete: jest.fn(),
}

function makeRequest(body: object): NextRequest {
  return new NextRequest("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  })
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    const { cookies } = jest.requireMock("next/headers") as { cookies: jest.Mock }
    cookies.mockResolvedValue(mockCookieStore)
  })

  it("returns sessionExpired when no cookie", async () => {
    mockCookieStore.get.mockReturnValue(undefined)
    const req = makeRequest({ message: "hi" })
    const res = await POST(req)
    const body = await res.json()
    expect(res.status).toBe(401)
    expect(body).toEqual({ sessionExpired: true })
  })

  it("pipes SSE stream from backend", async () => {
    mockCookieStore.get.mockReturnValue({ value: "test-session-id" })
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('data: {"token":"Hi"}\n\n'))
        c.close()
      },
    })
    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      body: stream,
      headers: new Headers({ "Content-Type": "text/event-stream" }),
    })

    const req = makeRequest({ message: "hello" })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toContain("text/event-stream")
  })

  it("returns sessionExpired and deletes cookie on 410", async () => {
    mockCookieStore.get.mockReturnValue({ value: "test-session-id" })
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 410, body: null })

    const req = makeRequest({ message: "hello" })
    const res = await POST(req)
    const body = await res.json()
    expect(res.status).toBe(410)
    expect(body).toEqual({ sessionExpired: true })
    expect(mockCookieStore.delete).toHaveBeenCalledWith("sessionId")
  })

  it("returns sessionExpired on 404", async () => {
    mockCookieStore.get.mockReturnValue({ value: "test-session-id" })
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 404, body: null })

    const req = makeRequest({ message: "hello" })
    const res = await POST(req)
    const body = await res.json()
    expect(res.status).toBe(404)
    expect(body).toEqual({ sessionExpired: true })
  })

  it("returns 503 on network failure", async () => {
    mockCookieStore.get.mockReturnValue({ value: "test-session-id" })
    ;(global.fetch as jest.Mock).mockRejectedValue(new Error("network error"))

    const req = makeRequest({ message: "hello" })
    const res = await POST(req)
    expect(res.status).toBe(503)
  })
})
