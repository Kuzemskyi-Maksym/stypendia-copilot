# Architecture

```mermaid
flowchart LR
  order["KPI order (PDF)"] -->|transcribed by hand, audited| pack["Rule pack<br/>rules/kpi-2026.json"]
  doc["Certificate, PDF, DOI or text"] --> extract["/api/extract"]
  pack -->|rule catalog without points| extract
  extract <-->|JSON| llm["Gemini<br/>Groq fallback for text"]
  extract -->|zod + rule checks| card["Suggestion with quotes<br/>and confidence"]
  card -->|student confirms or corrects| profile["Profile<br/>localStorage"]
  manual["Manual form"] --> profile
  profile --> engine["Rule engine<br/>lib/rules/engine.ts"]
  pack --> engine
  engine --> result["Points, ceilings,<br/>reasons, rating"]
  engine --> docx["Application form .docx<br/>and document checklist"]
  engine --> advise["/api/advise"]
  advise <-->|steps without points| llm
  advise -->|gain calculated by the engine| result
```

## Who decides what

| Decision | Made by |
|---|---|
| Which table row a document matches | The model suggests, the student confirms |
| Whether that row and result exist | Code: `checkProposal` in `lib/rules/catalog.ts` |
| How many points it gives, and every ceiling | Code: `calculate` in `lib/rules/engine.ts` |
| Whether it counts (period, document, publication status) | Code, with a reason for every item |
| How much an advised step would add | Code: `simulateGain` |

## Defences around the model

- Document text is passed as quoted data, separately from the system prompt.
- The answer is parsed with zod. Unknown keys, including any "points", are dropped. One retry, then manual entry.
- If a Gemini model is overloaded or times out, the next one is tried: 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite, for up to three rounds within 55 seconds.
- An unknown rule, or a level that contradicts the rule, is rejected.
- For pasted text, every quote must occur in the source. Invented quotes are removed and confidence drops to 40% or lower.
- Commands to the model inside a document raise a warning and cap confidence at 20%. Pasted text is scanned by code; for images and PDFs the model reports them, so that check is weaker.
- Advice that mentions forging, buying or backdating documents is filtered out after the model as well as forbidden in the prompt.
- Uploads: type is checked by content, 4 MB per request (images up to 8 MB are shrunk in the browser first), 10 requests a minute per address.
- The rate limit lives in the memory of one server instance, so it is best effort.

## Data flow and privacy

The profile stays in the browser. Name, phone and email are never sent to the server. A document chosen for reading passes through the server to the model provider and is not stored or logged by the app. The advisor receives rule ids, dates and flags, with titles removed. A pasted DOI is looked up in Crossref; pasted links are never fetched.
