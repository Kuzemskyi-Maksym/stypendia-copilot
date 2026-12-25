# Stypendia Copilot

Know your scholarship points before the committee does. Built for students of Igor Sikorsky KPI, Ukraine.

**Live demo:** https://stypendia-copilot.vercel.app (press "Load demo student" / «Показати на прикладі»)
**Demo video:** [docs/video/stypendia-copilot-demo.mp4](docs/video/stypendia-copilot-demo.mp4) (2:45, English voice-over and subtitles; the voice is synthetic)

![Result page for the demo student: 70 of 100 points, a breakdown by category and reasons for what is not counted](docs/screenshots/results.png)

![AI suggestion for a certificate: the table row, date, confidence and quotes from the document](docs/screenshots/ai-suggestion.png)

## The problem

Ukrainian universities add points to a student's scholarship rating for papers, contests, volunteering and more. At KPI the rules are a PDF order with a dense table, category ceilings and a list of required documents. The application is a Word file filled in by hand. Students miscount, lose points or do not apply.

## Who it's for

KPI students first. Any other university can be added with a rule pack, without changing the code.

## What it does

- Scores achievements by the 2026 KPI order (No. НОД/109/26) and gives a reason for everything that does not count.
- Reads certificates, diplomas and PDFs with AI, and suggests the matching table row with quotes and confidence.
- Estimates the rating with the official formula `R = 0.95 × average + 0.05 × extra points`.
- Compares "now" with "what if my paper is out in time".
- Shows where points are still available.
- Generates the application form (`.docx`) in the order of KPI's sample, with a document checklist.
- Ukrainian and English, light and dark theme, no account.

## How it works

The order becomes a **rule pack**. The **engine** applies it to the student's profile. **AI extraction** only fills in the profile, and the **advisor** only proposes steps: the engine scores both. The counted items go into the **.docx**. Diagram and details: [docs/architecture.md](docs/architecture.md).

## Why the AI is trustworthy here

- **It never scores.** The model sees a rule catalog without point values. Points come from code covered by tests.
- **It is checked.** Answers must match a zod schema and an existing table row. Quotes from pasted text must really be in that text.
- **It shows evidence.** Each suggestion comes with quotes, confidence and what is missing.
- **A person decides.** Nothing enters the profile until the student confirms it.

## Rule pack format

A pack is one JSON file: [`rules/kpi-2026.json`](rules/kpi-2026.json), described by [`lib/rules/schema.ts`](lib/rules/schema.ts). One table row looks like this:

```json
{
  "id": "contest_city",
  "categoryId": "contests",
  "label": { "uk": "Міське інтелектуальне змагання", "en": "City-level intellectual competition" },
  "attributes": { "level": "city" },
  "scoring": { "type": "byResult", "points": { "first": 60, "second": 50, "third": 40, "finalist": 30, "participant": 20 } },
  "document": { "uk": "Сертифікат…", "en": "Certificate…" },
  "section": "contests",
  "source": { "page": 3, "rowLabel": "Інтелектуальні змагання: міських" }
}
```

To add a university: open Profile → "Move your profile or use another university's rules", download the KPI pack as a template, edit it and load it back. An invalid pack is rejected. The `.docx` layout is still KPI's.

How each number maps to the order, and what is uncertain: [docs/rules-audit.md](docs/rules-audit.md) (in Ukrainian).

## Tech stack

Next.js 15 (App Router), React, TypeScript, Tailwind CSS, zod, docx, Vitest, Vercel. Gemini API, with Groq as a fallback for text.

## Run locally

Needs Node.js 22.12 or newer.

```bash
git clone https://github.com/Kuzemskyi-Maksym/stypendia-copilot.git
cd stypendia-copilot
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY and GROQ_API_KEY
npm run dev
```

Without keys everything works except the AI buttons, which explain that AI is not configured.

## Tests

```bash
npm test            # engine, AI validation with a mocked model, Word form
npm run lint
npm run typecheck
node scripts/walkthrough.mjs http://localhost:3000   # full flow in Chrome, needs a running server
```

`tests/fixtures/` holds fictional certificates, including one that tries to give orders to the AI.

## Privacy

The profile is stored in your browser and can be exported as JSON. Name, phone and email are never sent to the server. A document you choose to have read goes through the server to Google Gemini, under Google's terms, and the app does not store it. Pasted text goes to Gemini or Groq, and a pasted DOI is looked up in Crossref.

## Limitations

- An estimate, not a decision: the scholarship committee has the final word, and rules can change.
- Named state scholarships have no formula in this order. The app shows a plain sum, for comparison only, and treats the parliament and cabinet scholarships like the presidential one.
- The app does not check whether a document is genuine.
- The request limit is per server instance, so it is best effort.

## AI tools used

Claude Code (Claude Opus 5.6) did most of the implementation from the author's specification. Gemini and Groq run inside the product. Full statement: [docs/ai-disclosure.md](docs/ai-disclosure.md).

## What's next

Rule packs for more universities, a review of open questions with KPI's scholarship office, and separate rules for the parliament and cabinet scholarships.

## Built during Cosmo Hacks 2026

Solo project by Maksym Kuzemskyi, second-year student at Igor Sikorsky KPI. Hackathon period: 19 December 2026 to 18 January 2027. College+ division.

## License

[MIT](LICENSE). The documents in `docs/source/` belong to Igor Sikorsky KPI and are included as the source of the rules.

## Credits

[Next.js](https://nextjs.org), [docx](https://docx.js.org), [zod](https://zod.dev), [Golos Text](https://fonts.google.com/specimen/Golos+Text), [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/), and the [2024 KPI scholarship rules](https://dsr.kpi.ua/wp-content/uploads/2024/12/%D0%9D%D0%B0%D0%BA%D0%B0%D0%B7-%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B4%D0%BE%D0%B4%D0%B0%D1%82%D0%BE%D0%BA-2024.pdf).
