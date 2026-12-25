# Devpost submission

**Title:** Stypendia Copilot

**Tagline (54 characters):** Know your scholarship points before the committee does

## Inspiration

Every semester, students at my university, Igor Sikorsky KPI in Kyiv, try to work out how many extra scholarship points they get for papers, contests, hackathons and volunteering. The rules sit in a PDF order with a dense table: level against place, "in your field" or not, ceilings that depend on how many submissions you have. The application is a Word file filled in by hand. I went through this while counting my own points, and I wanted a tool that shows its working.

## What it does

- Scores achievements by KPI's real 2026 order and explains every item, including the ones that do not count and why.
- Reads a certificate, diploma or PDF and suggests the matching table row, with quotes from the document and a confidence level. The student confirms or corrects it.
- Shows the estimated rating with the university's official formula, and a what-if comparison for work still in progress.
- Suggests honest next steps, with the gain calculated by the engine.
- Generates the application form in the order of KPI's sample, plus a checklist of supporting documents.
- Works in Ukrainian and English, with no account. The profile stays in the browser.

## How we built it

The order became a rule pack: 23 table rows in JSON, checked by a zod schema, each with its page and row in the source. A pure TypeScript engine is the only place where points are calculated. Gemini reads documents and picks a row from a catalog that contains no point values. Its answer goes through schema validation, rule checks and quote checks before the student sees it. The interface is Next.js 15 with Tailwind, the Word file is created in the browser, and the site runs on Vercel.

I wrote the specification and Claude Code did most of the implementation. Details are under "AI disclosure".

## Challenges we ran into

- The order's PDF has no usable Cyrillic text layer, so the table was transcribed from page images, and the tests hold a second, separately typed copy of every number.
- The rules leave gaps. The table header has an asterisk with no footnote, and named state scholarships have no published formula in this order. The app labels these as estimates, and `docs/rules-audit.md` lists every doubt.
- The Groq and Gemini models in my first plan had been shut down, so model names are now configuration.
- Certificates are untrusted input. One of the test certificates has orders for the AI printed on it, and the app has to flag it.

## Accomplishments that we're proud of

- The model cannot invent points, because there is no path from its output to the score.
- Every "not counted" comes with a reason the student can act on.
- With no API key at all, scoring, the gap list and the Word form still work.

## What we learned

A language model is useful for reading messy documents and a poor choice for applying a table of rules. Splitting those two jobs made the product easier to test and easier to trust.

## What's next

- Rule packs for more Ukrainian universities. The format is open, and the app already loads a custom pack.
- A review of the open questions with KPI's scholarship office.
- Separate rules for the parliament and cabinet scholarships.

## Built with

`typescript` `next.js` `react` `tailwindcss` `zod` `docx` `gemini` `groq` `crossref` `vitest` `playwright` `vercel`

## AI disclosure

Paste the content of [ai-disclosure.md](ai-disclosure.md), after ticking what you really checked.

## Video script (2:45)

Recorded: [video/stypendia-copilot-demo.mp4](video/stypendia-copilot-demo.mp4), with an English voice-over and burned-in subtitles. The voice is synthetic (Kokoro). The same subtitles as a file: [.srt](video/stypendia-copilot-demo.srt). The lines, shortened to fit the picture, are in `scripts/video-cues.json`. To rebuild: `python scripts/make-voice.py`, then `node scripts/record-video.mjs` with `VOICE=<wav>`.

| Time | On screen | Voice |
|---|---|---|
| 0:00–0:05 | Face or title card | "Hi, I'm Maksym, and I'm competing in the College/University division." |
| 0:05–0:25 | The order PDF, scrolling through the table | "At my university in Kyiv, extra scholarship points are hidden in this order. Level against place, in your field or not, ceilings on top. Students miscount, lose points, or never apply. I counted mine by hand, and it was painful." |
| 0:25–0:45 | Load demo student, Result page | "This is Stypendia Copilot. Here is a made-up student with twelve achievements. Seventy points out of a hundred, split by category, and an estimated rating by the official formula." |
| 0:45–1:20 | Achievements, upload `tests/fixtures/city-hackathon-participant.png` | "She adds a certificate. The AI reads it and suggests a row of the table. It shows the exact quotes it relied on and how confident it is. She checks it, confirms, and the score goes from seventy to ninety." |
| 1:20–1:40 | Result, "Not counted, and why" | "Just as important is what does not count. This paper is outside the semester. This hackathon has no document. University-level participation gives nothing, because the order has a dash there." |
| 1:40–2:10 | Application, generate, open in Word | "One click fills in the application form in the university's own structure, and the checklist shows which documents are still missing." |
| 2:10–2:30 | Architecture diagram | "The order is a machine-readable rule pack. The AI only suggests a row. Code calculates every point, so the model cannot make them up. And if there is no AI at all, scoring still works." |
| 2:30–2:45 | Rule pack JSON, then the home page | "Any university can add its own rule pack without touching the code. The next one could be yours. Thank you." |

Practise the upload once before recording. If the AI answers slowly, cut the wait in editing.

## Submission checklist

- [ ] Division "College+" selected on Devpost, and named in the first seconds of the video
- [ ] Division and country updated in the Devpost profile; Discord joined
- [ ] GitHub repository is public
- [ ] Video of 2 to 3 minutes on YouTube, opens in a private window
- [ ] Live link works in a private window, including one certificate upload
- [ ] AI disclosure pasted, with only the checks really done
- [ ] Screenshots uploaded from `docs/screenshots/`
- [ ] Submitted by 7 January 2027 (official deadline: 18 January, 16:00 CST)
