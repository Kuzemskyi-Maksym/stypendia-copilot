// Walks through the app in real Chrome: checks the main flow and overflow, takes the README screenshots.
// Usage: node scripts/walkthrough.mjs http://localhost:3000 [--ai]
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:3000";
const withAi = process.argv.includes("--ai");
const shot = (page, name, fullPage = true) => page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage });
const browser = await chromium.launch({ channel: "chrome" });
const problems = [];

async function open(options) {
  const context = await browser.newContext({ acceptDownloads: true, ...options });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("status of 50") && problems.push(`console: ${m.text()}`));
  return page;
}
const fits = async (page, where) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (extra > 0) problems.push(`${where}: page is ${extra}px wider than the screen`);
};
const nav = (page, name) => page.getByRole("navigation").getByRole("link", { name, exact: true }).click();

try {
  // Desktop, demo student.
  const page = await open({ viewport: { width: 1280, height: 900 }, colorScheme: "light" });
  await page.goto(base);
  await shot(page, "home", false);
  await page.getByRole("button", { name: "Показати на прикладі" }).click();
  await page.waitForURL("**/results");
  await page.getByText("70 / 100").waitFor();
  await shot(page, "results");
  await page.getByRole("button", { name: "Іменна стипендія" }).click();
  await page.getByText("295", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "Академічна стипендія" }).click();

  if (withAi) {
    await page.getByRole("button", { name: /Порадь з огляду/ }).click();
    await page.getByText("Кроки від ШІ").waitFor({ timeout: 60_000 });
    await page.getByRole("region", { name: "Що ще можна зробити" }).screenshot({ path: "docs/screenshots/advisor.png" });
  }

  // Manual entry changes the score: city contest, participant, +20.
  await nav(page, "Досягнення");
  await page.getByRole("button", { name: "Додати вручну" }).click();
  await page.getByLabel("Що це за досягнення").selectOption("contest_city");
  await page.getByRole("combobox", { name: /^Результат/ }).selectOption("participant");
  await page.getByLabel("Назва заходу або публікації").fill("Код міста");
  await page.getByLabel("Дата").fill("2026-11-15");
  await page.getByLabel("Є підтвердний документ").check();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await page.getByText("90 / 100").waitFor();
  await page.getByRole("button", { name: "Видалити: Код міста" }).click();
  await page.getByText("70 / 100").waitFor();
  await page.getByRole("button", { name: "Повернути", exact: true }).click();
  await page.getByText("90 / 100").waitFor();
  await page.getByRole("button", { name: "Видалити: Код міста" }).click();

  // Upload.
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/city-hackathon-participant.png");
  if (withAi) {
    await page.getByRole("heading", { name: "Пропозиція ШІ" }).waitFor({ timeout: 60_000 });
    await page.getByRole("region", { name: "Пропозиція ШІ" }).screenshot({ path: "docs/screenshots/ai-suggestion.png" });
  } else {
    await page.getByText("ШІ на цьому сервері не налаштовано").waitFor();
  }
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, "achievements", false);

  // The suggestion card, with a stubbed API answer so the check does not depend on a model.
  const stub = { title: "Код міста", date: "2026-11-15", organizer: "ГО «Приклад»", participantName: "Іван Інший", ruleId: "contest_city", result: "participant", confidence: 0.9, evidence: ["брала участь у міському хакатоні"], missingInfo: [], warnings: [] };
  await page.route("**/api/extract", (r) => r.fulfill({ json: stub }));
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/city-hackathon-participant.png");
  await page.getByText("Імʼя в документі не збігається").waitFor();
  if (process.env.SHOTS_OUT) await page.screenshot({ path: `${process.env.SHOTS_OUT}/proposal.png` });
  await page.getByRole("button", { name: "Підтвердити" }).click();
  await page.getByText("90 / 100").waitFor();
  await page.unroute("**/api/extract");

  // Word form.
  await nav(page, "Подання");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Згенерувати подання (.docx)" }).click()]);
  assert.equal(file.suggestedFilename(), "Podannia.docx");
  if (process.env.DOCX_OUT) await file.saveAs(process.env.DOCX_OUT);
  await page.getByText("файл Podannia.docx завантажено").waitFor();
  await shot(page, "application");

  // The demo never destroys the student's own data, and a reload keeps the profile.
  await page.getByRole("button", { name: "Повернутися до мого профілю" }).click();
  await nav(page, "Профіль");
  await page.getByLabel("Прізвище, імʼя, по батькові").fill("Тестове Імʼя");
  await page.goto(base);
  await page.getByRole("button", { name: "Показати на прикладі" }).click();
  await page.getByRole("button", { name: "Повернутися до мого профілю" }).click();
  await nav(page, "Профіль");
  await page.waitForURL("**/onboarding");
  await page.reload();
  assert.equal(await page.getByLabel("Прізвище, імʼя, по батькові").inputValue(), "Тестове Імʼя");

  // Broken import changes nothing.
  await page.locator("summary").click();
  await page.locator('input[type="file"]').nth(1).setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"id":1}') });
  await page.getByText("не пройшов перевірку схеми").waitFor();

  // Phone, dark theme, English.
  const phone = await open({ viewport: { width: 360, height: 780 }, colorScheme: "dark", deviceScaleFactor: 2 });
  await phone.goto(base);
  await phone.getByRole("button", { name: "English" }).click();
  await fits(phone, "home");
  await phone.getByRole("button", { name: "Load demo student" }).click();
  await phone.waitForURL("**/results");
  await fits(phone, "results");
  await shot(phone, "mobile-dark", false);
  for (const name of ["Profile", "Achievements", "Application"]) {
    await nav(phone, name);
    await phone.getByRole("heading", { level: 1 }).waitFor();
    if (name === "Achievements") await phone.getByRole("button", { name: "Add by hand" }).click();
    await fits(phone, name);
    if (process.env.SHOTS_OUT) await phone.screenshot({ path: `${process.env.SHOTS_OUT}/m-${name}.png`, fullPage: true });
  }
  assert.deepEqual(problems, []);
  console.log("walkthrough passed");
} finally {
  await browser.close();
}
