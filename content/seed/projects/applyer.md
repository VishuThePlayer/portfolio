---
name: Applyer
order: 3
cover: jobs
summary: A local-first job search agent. It pulls fresh jobs straight from company career systems, scores fit and fills applications in your own browser through a Chrome extension.
tags: [Next.js, Hono, Chrome extension, LLM agents]
status: In progress
---

## The idea

Job boards are slow and stale. Applyer reads openings straight from the systems companies post them to, scores how well each one fits, and helps fill the application in your own browser, asking before anything is submitted.

## What it does

- Finds jobs through Greenhouse, Lever, Ashby, Workday and other career-system feeds, so every posting is real and dated
- Scores fit honestly and tracks the pipeline
- Fills applications in your own Chrome through an extension side panel, and pauses for you on CAPTCHAs and one-time codes

## How it's built

A Hono API on localhost, a Next.js workspace and a Chrome extension that runs browser tools for the agent. Jobs come from company APIs rather than LLM search, which costs no tokens. LLM calls go to Groq and fall back to a local model when the daily quota runs out.

Logins are encrypted at rest and are never sent to the model, written to logs or kept in memory.
