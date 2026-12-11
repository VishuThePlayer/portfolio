---
name: Asterick
order: 1
cover: jobs
summary: A local AI workbench with two workspaces. One drafts posts for X from the day's tech news, the other finds jobs and fills in applications in your own browser. Both stop and ask before anything is sent.
tags: [Rust, TypeScript, React, Chrome extension, LLM agents]
status: In progress
---

## What it is

Asterick is a workbench that runs on one laptop, with a chat and two workspaces.

- **X Manager** follows tech news, drafts posts for one account, and learns from which drafts get approved, edited or rejected.
- **Job Manager** reads openings from companies' own hiring systems, scores them against a profile and fills in applications.
- **Comma**, a Chrome extension, is how both read and act in a browser that is already signed in.

It grew out of Applyer, an earlier job-search agent that is now its job engine.

## The problem

A language model is good at the legwork and unreliable at the last step. A draft can state something its source never said. A form agent can press Submit on a form nobody has checked. Asterick is built around that gap: the model proposes, ordinary code checks, and a person decides.

<!-- diagram: asterick -->

## How it works

**Posts.** Stories come in from RSS feeds and Hacker News, and code merges and ranks them before any model is involved. For the best story the model writes several versions. Code rejects the ones that break fixed style rules, and a second model call scores the rest. Then the model has to quote the source for every factual claim, and code confirms each quote is really there. A draft whose claims can't be verified is dropped. What survives waits for approval.

**Applications.** Openings are scored by rules, not by a model. A chosen application joins a queue, and an agent fills in the form in a background tab through Comma. By default the run stops before the final submit and shows what the form holds.

**One model.** All of it runs against one local model on a single GPU, served by llama.cpp. The job engine can also use a hosted API.

## Decisions worth a look

- **Approval lives in the types.** Publishing takes a value that can only be built from a draft a person approved, and there is one way to build it. The model has no tool that approves or publishes. Posting means opening X's own compose window with the text filled in, and the person presses Post.
- **Code decides, the model proposes.** Style rules, score cut-offs, claim evidence and changes to the learned rules are all checked in code after the model answers. A learned rule has to cite decisions the model was actually shown, and it only takes effect once enough of them support it.
- **An append-only log, rendered fresh.** A conversation is never edited. Every request builds a new view of it: old tool results are shortened, tool calls cut off by a crash are closed with a stand-in result, and whatever changes each turn goes last, so the model server can reuse its cache for everything before it.
- **One GPU, three priorities.** One generation runs at a time. A chat reply goes first, then a button someone pressed, then scheduled work, which waits longer as the GPU gets hotter. A separate watchdog stops the model before memory or temperature become dangerous.
- **The extension can't be talked into things.** Which sites a program may click and type on is decided only in Comma's own side panel, so nothing that calls it can grant itself access. It refuses password and card fields from outside callers, and holds a click that would submit a form until a person allows it.
- **Secrets stay out of prompts.** Saved logins are encrypted on disk and decrypted only to fill in one form. They never appear in events, logs or prompts.
- **Little to lose in a crash.** Each model call's result is stored before the next one starts, and the core's state sits in one SQLite file with a single writer.

## Stack

Rust (Axum, Tokio, SQLite) for the core, the X pipeline and the server. React and Vite for the interface. TypeScript (Hono) for the job engine. A Manifest V3 Chrome extension for the browser. llama.cpp for the model.

## Where it stands

In progress, and the source is private. Two known gaps: the job engine's model calls don't go through the priority queue yet, and the job side doesn't learn from decisions the way the X side does.
