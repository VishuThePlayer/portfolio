---
name: Asterick
order: 1
cover: jobs
summary: A local AI workbench with two workspaces, one that drafts posts for X and one that finds jobs and fills applications in your own browser, asking before anything is sent.
tags: [Rust, TypeScript, React, Chrome extension, LLM agents]
status: In progress
---

## The idea

Writing worth reading and applying to jobs both eat hours of repetitive work. Asterick does the legwork on your own machine and leaves the decision to you. It grew out of Applyer, my earlier job search agent.

## What it does

- **X Manager** gathers stories from RSS feeds and Hacker News, drafts several versions of a post, checks them against house rules and a reviewer model, and keeps the best one for approval
- **Job Manager** reads openings straight from company career systems, scores how well each fits and fills applications in your own browser
- Nothing posts or submits by itself

## How it's built

A Rust engine (an agent loop, tools and a SQLite store behind an Axum server) with a React interface on top. The job engine is a TypeScript API, and a Chrome extension called Comma is the app's hands in the browser. It runs on a local model, or on Groq when configured.

The approval step is enforced in the types: an approved draft can only be created by the person's action, and the model has no publish tool.

## Trusting the browser

Comma only clicks and types on sites the user has allowed from its side panel, so a program calling it cannot grant itself access. It refuses password and card fields.
