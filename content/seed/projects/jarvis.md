---
name: Jarvis
order: 2
cover: terminal
summary: An AI assistant runtime you can talk to from the terminal, an HTTP API or Telegram, with streaming, long-term memory and tool routing.
tags: [TypeScript, Node.js, PostgreSQL, OpenAI, Zod]
source: https://github.com/VishuThePlayer/jarvis
---

## The idea

One assistant, reachable from wherever I am: a terminal, an HTTP API, or Telegram. Same memory and tools behind all three.

## What it does

- Streaming chat with conversation history and a choice of model
- API-key authentication, rate limiting and health checks on the HTTP API
- Tool routing for running commands, recalling memory and searching the web

## How it's built

Conversations, run history and long-term memory are stored in PostgreSQL. Storage sits behind adapters, so it can also run fully in memory, and an optional Zep integration adds memory search.
