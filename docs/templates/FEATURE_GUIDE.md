# <Feature Name> Integration Guide

> **Audience:** Developers & team members wanting a clear, visual, human-friendly explanation of how `<Feature Name>` works in this codebase (not agent instructions).

---

## TL;DR — How It Works

Summarize the mental model in 2–4 plain-English bullet points. State the golden rule of this feature in a blockquote:

> **Golden Rule:** _e.g., REST is the source of truth; Socket.IO is the live accelerator._

---

## 1. End-to-End Flow

Include a clean Mermaid sequence diagram or flowchart based on the **actual code** (quote labels with special characters; avoid HTML tags like `<br/>` in labels).

```mermaid
sequenceDiagram
    participant User
    participant UI as React Component
    participant API as Backend API

    User->>UI: Triggers action
    UI->>API: Sends request
    API-->>UI: Returns response
    UI-->>User: Updates state & shows feedback
```

---

## 2. States & Edge Cases

Add a Mermaid `stateDiagram-v2` or concise table for status transitions, retries, or fallbacks.

| State / Condition | What the UI Does |
| :--- | :--- |
| `loading` | Skeleton / disabled controls |
| `error` | Toast + retry action |
| `fallback` | Graceful degradation |

---

## 3. Key Files Map

| File | Responsibility |
| :--- | :--- |
| `features/<name>/api.ts` | API functions & headers |
| `features/<name>/hooks.ts` | React Query hooks & cache invalidation |
| `features/<name>/components/...` | Main interactive UI |

---

## 4. Gaps & Known Limitations

List **real, honest gaps** observed directly in the code (not generic wishes):

1. **Gap title:** Clear 1–2 sentence explanation of what happens today and what to watch out for.
2. **Gap title:** Backend-pending items or UX/edge-case limitations.
