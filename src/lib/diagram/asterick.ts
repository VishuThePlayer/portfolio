import type { Box, Scene } from "./scene";

// Asterick's system design: two pipelines that meet at one bar, the person's approval.
// Wide: both run left to right, the bar stands between them and the outside world.
// Narrow: they run down side by side, and the bar lies across the bottom.

// Wide: six columns of boxes, then the bar, then what happens outside.
const column = (index: number) => 8 + index * 98;
const top = (index: number): Box => [column(index), 84, 82, 44];
const bottom = (index: number): Box => [column(index), 256, 82, 44];

// Narrow: two columns of six rows.
const left = (row: number): Box => [12, 22 + row * 48, 128, 32];
const right = (row: number): Box => [200, 22 + row * 48, 128, 32];

export const asterick: Scene = {
  caption: "Two pipelines, one rule: whatever leaves the machine crosses the approval bar first.",
  size: { wide: [800, 320], narrow: [340, 434] },

  nodes: [
    { id: "feeds", label: "Feeds", kind: "outside", wide: top(0), narrow: left(0) },
    { id: "rank", label: "Rank", kind: "code", wide: top(1), narrow: left(1) },
    { id: "write", label: "Write", kind: "model", wide: top(2), narrow: left(2) },
    { id: "check", label: "Check", kind: "code", wide: top(3), narrow: left(3) },
    { id: "review", label: "Review", kind: "model", wide: top(4), narrow: left(4) },
    { id: "verify", label: "Verify", kind: "code", wide: top(5), narrow: left(5) },

    { id: "sites", label: "Job sites", kind: "outside", wide: bottom(0), narrow: right(0) },
    { id: "score", label: "Score", kind: "code", wide: bottom(1), narrow: right(1) },
    { id: "queue", label: "Queue", kind: "code", wide: bottom(2), narrow: right(2) },
    { id: "agent", label: "Agent", kind: "model", wide: bottom(3), narrow: right(3) },
    { id: "comma", label: "Comma", kind: "code", tag: "extension", wide: bottom(4), narrow: right(4) },
    { id: "tab", label: "Your tab", kind: "code", tag: "browser", wide: bottom(5), narrow: right(5) },

    { id: "gate", label: "Your approval", kind: "gate", wide: [608, 84, 76, 216], narrow: [12, 318, 316, 40] },
    { id: "post", label: "Post on X", kind: "outside", wide: [710, 84, 82, 44], narrow: [12, 382, 96, 32] },
    { id: "submit", label: "Submit", kind: "outside", wide: [710, 256, 82, 44], narrow: [232, 382, 96, 32] },
    { id: "learn", label: "Learn", kind: "model", wide: [400, 22, 180, 30], narrow: [118, 382, 104, 32] },

    {
      id: "model",
      label: "One local model, one generation at a time, chat first",
      narrowLabel: "One local model",
      kind: "bus",
      wide: [204, 170, 376, 30],
      narrow: [160, 118, 20, 128],
    },
  ],

  edges: [
    { from: "feeds", to: "rank" },
    { from: "rank", to: "write" },
    { from: "write", to: "check" },
    { from: "check", to: "review" },
    { from: "review", to: "verify" },
    { from: "verify", to: "gate", narrow: [[60, 294], [60, 318]] },
    { from: "gate", to: "post" },

    { from: "sites", to: "score" },
    { from: "score", to: "queue" },
    { from: "queue", to: "agent" },
    { from: "agent", to: "comma" },
    { from: "comma", to: "tab" },
    { from: "tab", to: "gate", narrow: [[280, 294], [280, 318]] },
    { from: "gate", to: "submit" },

    // The way back: decisions at the bar become rules for the writer.
    { from: "gate", to: "learn", wide: [[646, 84], [646, 37], [580, 37]] },
    {
      from: "learn",
      to: "write",
      wide: [[400, 37], [245, 37], [245, 84]],
      narrow: [[170, 414], [170, 426], [4, 426], [4, 134], [12, 134]],
    },

    { from: "write", to: "model", tap: true },
    { from: "review", to: "model", tap: true },
    { from: "model", to: "agent", tap: true },
  ],

  frames: {
    wide: [
      [98, 6, 490, 134],
      [98, 228, 292, 84],
      [394, 228, 194, 84],
    ],
    narrow: [],
  },
  titles: {
    wide: [
      { text: "X MANAGER · RUST", at: [108, 21] },
      { text: "JOB MANAGER · TYPESCRIPT", at: [108, 242] },
      { text: "YOUR BROWSER", at: [404, 242] },
    ],
    narrow: [
      { text: "X MANAGER", at: [12, 11] },
      { text: "JOB MANAGER", at: [200, 11] },
    ],
  },

  flows: [
    {
      id: "post",
      name: "Posting",
      steps: [
        { node: "feeds", text: "Stories arrive on a schedule from RSS feeds and Hacker News." },
        { node: "rank", text: "Reports of the same story are merged, then stories are ranked with plain arithmetic. No model yet." },
        { node: "write", text: "The model drafts several versions from the article's own text, following the style rules learned so far." },
        { node: "check", text: "Rules written in code throw out drafts that break the house style or mention details the source doesn't have." },
        { node: "review", text: "A second model call scores every version. If none is good enough, the writer gets one more round and is told why." },
        { node: "verify", text: "Each factual claim must carry an exact quote. Code checks that the quote is in the source, or the draft is dropped." },
        { node: "gate", text: "The draft waits for you: approve, edit or reject. The publish step only accepts a draft you approved." },
        { node: "post", text: "X's own compose window opens with the text filled in. You press Post yourself." },
      ],
    },
    {
      id: "apply",
      name: "Applying",
      steps: [
        { node: "sites", text: "Openings are read from the hiring systems companies publish through, so the details are first-hand." },
        { node: "score", text: "Each opening is scored against your profile by rules in code, at no model cost." },
        { node: "queue", text: "The applications you pick wait in a queue that survives restarts. Two runs never work on the same job." },
        { node: "agent", text: "An agent works through the form step by step. Saved logins stay encrypted and never enter a prompt." },
        { node: "comma", text: "A Chrome extension does the clicking and typing in the browser. You can pause it from its panel at any moment." },
        { node: "tab", text: "The form is filled in a background tab of your own browser. The tab comes forward only when it needs you." },
        { node: "gate", text: "By default the run stops before the final submit and shows you what the form holds. It goes on only if you allow it." },
        { node: "submit", text: "The form is submitted and the job is marked as applied." },
      ],
    },
    {
      id: "learn",
      name: "Learning",
      steps: [
        { node: "gate", text: "Every approve, edit and reject is recorded as a decision, together with what you changed." },
        { node: "learn", text: "A model call proposes style rules from those decisions. Code accepts a rule only if enough decisions back it." },
        { node: "write", text: "The next drafts are written with the active rules and with examples of what you approved and rejected." },
      ],
    },
  ],
};
