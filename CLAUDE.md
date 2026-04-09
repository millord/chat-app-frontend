# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

- `npm run dev` — start development server
- `npm run build` — production build
- `npm run lint` — run ESLint (no test runner configured)

## Architecture

- **Next.js 16.2.3 App Router** — all routes live under `app/`; no Pages Router
- **Tailwind CSS v4** — uses `@import "tailwindcss"` syntax; theme configured via CSS custom properties in `app/globals.css` (no `tailwind.config.js`)
- Path alias `@/*` maps to the project root
- No external state management — use React built-ins (Server Actions, `useActionState`)
- Components that use browser APIs or hooks must have `"use client"` at the top
