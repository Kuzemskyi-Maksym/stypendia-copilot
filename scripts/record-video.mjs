// Records the demo video: real screen capture of the live app through Playwright, with burned-in English subtitles.
// Usage: node scripts/record-video.mjs [https://stypendia-copilot.vercel.app]     Needs Chrome and ffmpeg.
// ORDER_PAGES="p3.png;p4.png;p5.png" lists the order pages as images (docs/source/Nakaz_dod_baly_2026.pdf, pages 3-5).
// Scenes are recorded in parallel and joined. The wait for the AI answer is cut, and the subtitles say so.
import { execFile, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { once } from "node:events";
import { promisify } from "node:util";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "https://stypendia-copilot.vercel.app";
// REUSE=<work folder> edits an earlier recording again without recording it anew.
const work = process.env.REUSE ?? mkdtempSync(join(tmpdir(), "stypendia-video-"));
const outDir = resolve("docs/video");
mkdirSync(outDir, { recursive: true });
const W = 1280, H = 640, SCALE = 1.5; // 1920×960 picture, 120 px subtitle bar below
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slide = (body, bg = "#0e1320", ink = "#eaeef8") => `<!doctype html><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;background:${bg};color:${ink};font-family:"Segoe UI",Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 72px}
  h1{font-size:42px;line-height:1.2;letter-spacing:-.01em}h2{font-size:34px;margin-bottom:28px}p{font-size:26px;color:#a3aec6;margin-top:18px}
  .row{display:flex;align-items:stretch;gap:18px}.box{flex:1;border-radius:10px;background:#171e2f;border:1px solid #303b55;padding:22px;font-size:21px;line-height:1.4;color:#c5cde0}
  .box b{display:block;font-size:25px;color:#fff;margin-bottom:8px}.box.main{background:#1d47c4;border-color:#8fabff;color:#e4eaff}.arrow{align-self:center;font-size:34px;color:#8fabff}
  pre{font:21px/1.5 Consolas,monospace;color:#c5cde0;background:#171e2f;border:1px solid #303b55;border-radius:10px;padding:22px}</style>${body}`;
const image = (path) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;

const scenes = [
  {
    length: 5,
    cues: [[0, "Hi, I'm Maksym, and I'm competing in the College/University division."]],
    async run({ page }) {
      await page.setContent(slide("<h1>Maksym Kuzemskyi — College/University division</h1><p>Stypendia Copilot · Cosmo Hacks 2026</p>"));
    },
  },
  {
    length: 20,
    cues: [
      [0, "At my university in Kyiv, the rules for extra scholarship points are in this PDF order."],
      [6, "Level against place, in your field or not, ceilings on top."],
      [12, "Students miscount, lose points, or never apply. I had to count my own points by hand."],
    ],
    async run({ page, until }) {
      const pages = process.env.ORDER_PAGES.split(";").map((p) => `<img src="${image(p)}" style="display:block;width:1180px;margin:24px auto;box-shadow:0 2px 12px #0003">`);
      await page.setContent(`<body style="margin:0;background:#c9cfda">${pages.join("")}`);
      await until(3);
      await page.evaluate(async () => {
        const end = document.documentElement.scrollHeight - innerHeight - 380, t0 = performance.now(), ms = 15000;
        await new Promise((done) => {
          const step = (t) => { const k = Math.min(1, (t - t0) / ms); scrollTo(0, end * k); if (k < 1) requestAnimationFrame(step); else done(); };
          requestAnimationFrame(step);
        });
      });
    },
  },
  {
    length: 55,
    cues: [
      [0, "This is Stypendia Copilot. Let's load a made-up student with twelve achievements."],
      [7, "70 points out of 100, split by category, and an estimated rating by the official formula."],
      [16, "Now she adds a certificate from a city hackathon."],
      [22, "The AI reads it and suggests a row of the table. (Waiting time is cut.)"],
      [29, "It shows the exact quotes it relied on and how confident it is."],
      [38, "She checks the suggestion and confirms it."],
      [44, "The score goes from 70 to 90. The points come from code, not from the AI."],
    ],
    async run({ page, until, click, scroll, cut, prepare, snap }) {
      await prepare("/");
      await until(3.5);
      await click(page.getByRole("button", { name: "Load demo student" }));
      await page.waitForURL("**/results");
      await until(9);
      await scroll(330);
      await until(15);
      await scroll(0);
      await click(page.getByRole("navigation").getByRole("link", { name: "Achievements" }));
      await page.getByText("Choose or drop a file").waitFor();
      await until(18);
      await page.evaluate((src) => {
        const d = document.createElement("div");
        d.id = "peek";
        d.style.cssText = "position:fixed;inset:0;z-index:9998;background:#0e1320cc;display:grid;place-items:center";
        d.innerHTML = `<img src="${src}" style="height:560px;border-radius:6px">`;
        document.body.append(d);
      }, image("tests/fixtures/city-hackathon-participant.png"));
      await snap();
      await until(21.5);
      await page.evaluate(() => document.getElementById("peek").remove());
      await click(page.getByText("Choose or drop a file"), false);
      await page.locator('input[type="file"]').setInputFiles("tests/fixtures/city-hackathon-participant.png");
      await page.getByText("Reading the document").waitFor();
      await until(24.5);
      const card = page.getByRole("heading", { name: "AI suggestion" });
      await cut(() => card.waitFor({ timeout: 60_000 }));
      await scroll(await card.evaluate((e) => e.getBoundingClientRect().top + scrollY - 40));
      await until(39);
      await click(page.getByRole("button", { name: "Confirm" }));
      await scroll(0);
      await page.getByText("90 / 100").waitFor();
      await until(50);
      await scroll(560);
    },
  },
  {
    length: 20,
    cues: [
      [0, "Just as important is what does not count, and why."],
      [5, "This hackathon has no document. This paper is outside the semester."],
      [12, "University-level participation gives nothing: the order has a dash there."],
    ],
    async run({ page, until, scroll, prepare, mark }) {
      await prepare("/results", true);
      const box = page.getByRole("region", { name: "Not counted, and why" });
      await until(2);
      await scroll(await box.evaluate((e) => e.getBoundingClientRect().top + scrollY - 30));
      await until(5.5);
      await mark(box.locator("li", { hasText: "Example Global Hackathon" }));
      await until(8.5);
      await mark(box.locator("li", { hasText: "Energy-aware routing" }));
      await until(12);
      await mark(box.locator("li", { hasText: "Хакатон першокурсників" }));
    },
  },
  {
    length: 30,
    cues: [
      [0, "One click fills in the application form."],
      [8, "The generated Word file follows the university's own structure, in Ukrainian."],
      [20, "The checklist shows which documents are still missing."],
    ],
    async run({ page, until, click, scroll, prepare }) {
      await prepare("/application", true);
      await until(3);
      const [file] = await Promise.all([page.waitForEvent("download"), click(page.getByRole("button", { name: "Generate the form (.docx)" }))]);
      const path = join(work, "Podannia.docx");
      await file.saveAs(path);
      await until(8);
      await page.addScriptTag({ path: "node_modules/jszip/dist/jszip.min.js" });
      await page.addScriptTag({ path: "node_modules/docx-preview/dist/docx-preview.min.js" });
      await page.evaluate(async (b64) => {
        const d = document.createElement("div");
        d.id = "word";
        d.style.cssText = "position:fixed;inset:0;z-index:9998;overflow:auto;background:#8a93a6";
        document.body.append(d);
        await window.docx.renderAsync(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), d);
      }, readFileSync(path).toString("base64"));
      await until(11);
      await page.evaluate(() => document.getElementById("word").scrollTo({ top: 420, behavior: "smooth" }));
      await until(15.5);
      await page.evaluate(() => document.getElementById("word").scrollTo({ top: 1000, behavior: "smooth" }));
      await until(20);
      await page.evaluate(() => document.getElementById("word").remove());
      await scroll(await page.getByRole("heading", { name: "Document checklist" }).evaluate((e) => e.getBoundingClientRect().top + scrollY - 40));
    },
  },
  {
    length: 20,
    cues: [
      [0, "The order is a machine-readable rule pack. The AI only suggests a row."],
      [7, "Code calculates every point, so the model cannot make them up."],
      [13, "And with no AI at all, scoring and the form still work."],
    ],
    async run({ page }) {
      await page.setContent(slide(`<h2>How it works</h2><div class="row">
        <div class="box"><b>AI reads</b>Gemini suggests a table row, with quotes. It never sees point values.</div><div class="arrow">→</div>
        <div class="box"><b>Student confirms</b>Nothing is saved without a person's decision.</div><div class="arrow">→</div>
        <div class="box main"><b>Engine scores</b>Tested code applies the rule pack: 23 rows, ceilings, periods, documents.</div><div class="arrow">→</div>
        <div class="box"><b>Result</b>Points with reasons, the rating, and the Word form.</div></div>`));
    },
  },
  {
    length: 15,
    cues: [
      [0, "Any university can add its own rule pack without touching the code."],
      [6, "The next one could be yours. Thank you."],
    ],
    async run({ page, until, prepare }) {
      const pack = JSON.parse(readFileSync("rules/kpi-2026.json", "utf8"));
      const { id, label, scoring, source } = pack.rules.find((r) => r.id === "contest_city");
      const one = (v) => JSON.stringify(v).replace(/([:,])"/g, '$1 "').replace(/:(\d)/g, ": $1");
      const json = `{\n  "id": ${one(id)},\n  "label": {\n    "uk": ${one(label.uk)},\n    "en": ${one(label.en)}\n  },\n  "scoring": {\n    "type": "byResult",\n    "points": ${one(scoring.points)}\n  },\n  "source": ${one(source)}\n}`;
      await page.setContent(slide(`<h2>One row of a rule pack</h2><pre style="font-size:18px">${json}</pre>`));
      await until(6);
      await prepare("/");
    },
  },
];

const cursor = () => {
  const add = () => {
    if (document.getElementById("fake-cursor") || !document.body) return;
    const c = document.createElement("div");
    c.id = "fake-cursor";
    c.style.cssText = "position:fixed;left:-40px;top:-40px;z-index:9999;width:22px;height:22px;margin:-11px;border-radius:50%;background:#1d47c466;border:2px solid #1d47c4;pointer-events:none;transition:transform .12s";
    document.body.append(c);
    addEventListener("mousemove", (e) => { c.style.left = `${e.clientX}px`; c.style.top = `${e.clientY}px`; });
    addEventListener("mousedown", () => (c.style.transform = "scale(.6)"));
    addEventListener("mouseup", () => (c.style.transform = ""));
  };
  addEventListener("load", () => setTimeout(add, 300));
};

async function record(scene, index) {
  const browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, colorScheme: "light", acceptDownloads: true });
  await context.addInitScript(cursor);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const cdp = await context.newCDPSession(page);
  const frames = [];
  let start = 0, removed = 0, paused = false;
  const now = () => (Date.now() - start - removed) / 1000;
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
    void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (start && !paused) frames.push({ t: now(), data });
  });
  let at = [W / 2, H / 2];
  const tools = {
    page,
    until: async (s) => { const left = s - now(); if (left > 0) await sleep(left * 1000); else if (left < -1) console.warn(`scene ${index}: ${(-left).toFixed(1)}s late at ${s}s`); },
    scroll: async (top) => { await page.evaluate((y) => scrollTo({ top: y, behavior: "smooth" }), top); await sleep(700); },
    click: async (locator, press = true) => {
      const b = await locator.boundingBox();
      const to = [b.x + b.width / 2, b.y + b.height / 2];
      for (let i = 1; i <= 20; i++) { await page.mouse.move(at[0] + ((to[0] - at[0]) * i) / 20, at[1] + ((to[1] - at[1]) * i) / 20); await sleep(22); }
      at = to;
      await sleep(200);
      if (press) await page.mouse.click(...to);
    },
    mark: (locator) => locator.evaluate((e) => {
      document.querySelectorAll("[data-mark]").forEach((x) => { x.style.outline = ""; delete x.dataset.mark; });
      e.dataset.mark = "1";
      e.style.outline = "3px solid #1d47c4";
      e.style.outlineOffset = "4px";
    }),
    cut: async (wait) => { const t = Date.now(); paused = true; await wait(); removed += Date.now() - t; paused = false; await tools.snap(); },
    // A still page sends no screencast frames, so take one by hand.
    snap: async () => { const t = now(); const shot = await page.screenshot({ type: "jpeg", quality: 92 }); frames.push({ t, data: shot.toString("base64") }); },
    // Opens an app page in English, optionally with the demo student. Loading is not part of the video.
    prepare: (path, demo = false) => tools.cut(async () => {
      await page.goto(base);
      await page.evaluate(() => localStorage.setItem("stypendia:lang", "en"));
      await page.reload();
      if (demo) { await page.getByRole("button", { name: "Load demo student" }).click(); await page.waitForURL("**/results"); }
      if (path !== "/" && !page.url().endsWith(path)) await page.goto(base + path);
      await page.getByRole("heading", { level: 1 }).waitFor();
      await sleep(600);
    }),
  };
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 2, maxWidth: W * SCALE, maxHeight: H * SCALE });
  start = Date.now();
  await scene.run(tools);
  await tools.until(scene.length);
  await cdp.send("Page.stopScreencast");
  await browser.close();

  // Skip the blank page before the first real content.
  const usable = frames.filter((f) => f.t < scene.length).sort((a, b) => a.t - b.t);
  const first = usable.findIndex((f) => f.data.length > 12_000);
  const list = usable.slice(Math.max(0, first));
  list[0].t = 0;
  const manifest = list.map((f, i) => {
    const name = `s${index}-${String(i).padStart(5, "0")}.jpg`;
    writeFileSync(join(work, name), Buffer.from(f.data, "base64"));
    return { t: f.t, name };
  });
  writeFileSync(join(work, `s${index}.json`), JSON.stringify(manifest));
}

// Encoding starts only when every scene is recorded: it would starve the recording.
// Each of the 30 frames a second is chosen here, so timing does not depend on ffmpeg filters.
async function encode(scene, index) {
  const list = JSON.parse(readFileSync(join(work, `s${index}.json`), "utf8"));
  const encoder = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "scale=1920:960,pad=1920:1080:0:0:color=0x0b0f1a,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", `s${index}.mp4`], { cwd: work, stdio: ["pipe", "inherit", "inherit"] });
  const closed = once(encoder, "close");
  let k = -1, data;
  for (let n = 0; n < scene.length * 30; n++) {
    const before = k;
    while (k + 1 < list.length && list[k + 1].t <= n / 30) k++;
    if (k !== before) data = readFileSync(join(work, list[k].name));
    if (!encoder.stdin.write(data)) await once(encoder.stdin, "drain");
  }
  encoder.stdin.end();
  const [code] = await closed;
  if (code) throw new Error(`ffmpeg failed on scene ${index}`);
}
const ffmpeg = (...args) => promisify(execFile)("ffmpeg", ["-y", "-loglevel", "error", ...args], { cwd: work });

const stamp = (s, sep, digits) => {
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(Math.floor(s % 60))}${sep}${p(Math.round((s % 1) * 10 ** digits), digits)}`;
};
let offset = 0;
const cues = scenes.flatMap((scene) => {
  const result = scene.cues.map(([from, text], i) => ({ from: offset + from, to: offset + (scene.cues[i + 1]?.[0] ?? scene.length) - 0.1, text }));
  offset += scene.length;
  return result;
});

if (!process.env.REUSE) await Promise.all(scenes.map(record));
await Promise.all(scenes.map(encode));
writeFileSync(join(outDir, "stypendia-copilot-demo.srt"), cues.map((c, i) => `${i + 1}\n${stamp(c.from, ",", 3)} --> ${stamp(c.to, ",", 3)}\n${c.text}\n`).join("\n"));
writeFileSync(join(work, "subs.ass"), `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV
Style: Default,Segoe UI,42,&H00FFFFFF,&H00000000,0,1,0,0,2,60,60,34
[Events]
Format: Layer, Start, End, Style, Text
${cues.map((c) => `Dialogue: 0,${stamp(c.from, ".", 2).slice(1)},${stamp(c.to, ".", 2).slice(1)},Default,${c.text}`).join("\n")}
`);
writeFileSync(join(work, "all.txt"), scenes.map((_, i) => `file s${i}.mp4`).join("\n"));
await ffmpeg("-f", "concat", "-i", "all.txt", "-vf", "ass=subs.ass", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-movflags", "+faststart", join(outDir, "stypendia-copilot-demo.mp4"));
console.log(`done: ${offset}s, work files in ${work}`);
