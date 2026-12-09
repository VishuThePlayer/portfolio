---
name: BoltBayAI
order: 1
cover: gateway
summary: One API for every AI model, with auth, per-customer rate limits in Redis and usage tracking. In production with paying customers.
tags: [TypeScript, Express, PostgreSQL, Redis, Zod]
live: https://theboltbay.com/
status: Live
---

## The problem

Teams that use several AI models end up juggling a key, an SDK and a billing page per provider. BoltBayAI puts one API in front of all of them.

## What it does

- One endpoint and one API key for every supported model
- Authentication, per-customer rate limits and usage tracking built in
- Running in production for paying customers

## How it's built

The gateway is a TypeScript and Express service. PostgreSQL stores customers, keys and usage. Requests are validated with Zod before they reach a provider.

Rate limits live in Redis: every customer has a daily budget, so one heavy user can't use up capacity everyone else shares.

## Running it

It runs on a VPS. Releases go out through SSH scripts with zero downtime, and Grafana dashboards watch the service.
