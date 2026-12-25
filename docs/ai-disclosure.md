# AI disclosure

## During development

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.6, Anthropic) | Writing the code, tests, interface, documentation, demo data and test certificates from my written specification. Transcribing the points table from the page images of the order. Running tests and a browser walkthrough. Deploying to Vercel. Recording and subtitling the demo video with a Playwright script. |
| Kokoro-82M (open text-to-speech model, run locally) | The voice in the demo video. It is a stock synthetic voice, not a recording or a clone of mine. |

I wrote the specification: the problem, the features, the rule that only code calculates points, the technology stack and the acceptance criteria. Claude Code did most of the implementation.

## Checked by me

<!-- Maksym: tick only what you have really done before submitting. -->

- [ ] Compared every row of `docs/rules-audit.md` with the order
- [ ] Read `lib/rules/engine.ts` and can explain how ceilings, periods and duplicates work
- [ ] Read `lib/llm/extract.ts` and can explain how the model's answer is validated
- [ ] Calculated my own points by hand and compared them with the app
- [ ] Opened the generated `.docx` in Word and compared it with the KPI sample

## Inside the product

| Model | Used for | Not used for |
|---|---|---|
| Google Gemini (`gemini-3.8-flash`, then `gemini-3.6-flash` and `gemini-3.5-flash-lite` if it is overloaded; configurable) | Reading certificates, diplomas and PDFs; suggesting a table row with quotes and confidence; suggesting next steps | Calculating points, deciding what counts, filling in the form without confirmation |
| Groq (`openai/gpt-oss-120b`, configurable) | Fallback for text-only requests | Images and PDFs |

Without API keys the app still works: manual entry, scoring, the gap list and the Word form use no AI.
