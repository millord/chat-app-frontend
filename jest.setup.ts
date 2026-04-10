// Polyfills for jsdom — Node 18+ has these but jsdom doesn't always forward them
const { TextEncoder, TextDecoder } = require("util") as typeof import("util")
global.TextEncoder = TextEncoder as typeof global.TextEncoder
global.TextDecoder = TextDecoder as typeof global.TextDecoder

const { ReadableStream } = require("node:stream/web") as typeof import("node:stream/web")
global.ReadableStream = ReadableStream as unknown as typeof global.ReadableStream

// Mock fetch globally so each test can configure it
global.fetch = jest.fn()

// Mock scrollIntoView (not implemented in jsdom)
if (typeof Element !== "undefined") {
  Element.prototype.scrollIntoView = jest.fn()
}
