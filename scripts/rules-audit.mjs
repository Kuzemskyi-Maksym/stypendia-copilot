// Regenerates docs/rules-audit.md from the rule pack, so the audit can never drift from the data.
import { readFileSync, writeFileSync } from "node:fs";

const pack = JSON.parse(readFileSync("rules/kpi-2026.json", "utf8"));
const cat = Object.fromEntries(pack.categories.map((c) => [c.id, c]));
const pts = (r) => {
  const s = r.scoring;
  const cap = cat[r.categoryId].countCap;
  if (s.type === "byResult") return Object.entries(s.points).map(([k, v]) => `${pack.resultLabels[k].uk}: ${v ?? "–"}`).join(" · ");
  const base = s.type === "upTo" ? `до ${s.max}` : `${s.points}${r.perPerson ? " на особу" : ""}`;
  return cap ? `${base}; стеля: ${cap.one} за одне, ${cap.many} за два і більше` : base;
};
const doubtful = pack.rules.filter((r) => r.uncertain);
const md = `# Звірка правил: ${pack.order.uk}

Згенеровано з \`rules/kpi-2026.json\` командою \`npm run audit:rules\`. Рядки перенесено вручну із зображень сторінок 3–5 файлу \`docs/source/Nakaz_dod_baly_2026.pdf\` (текстовий шар PDF не містить кирилиці). ⚠️ позначає рядок із приміткою нижче.

| С. | Рядок наказу | id у JSON | Бали |
|---|---|---|---|
${pack.rules.map((r) => `| ${r.source.page} | ${r.source.rowLabel}${r.uncertain ? " ⚠️" : ""} | \`${r.id}\` | ${pts(r)} |`).join("\n")}

Усього рядків: ${pack.rules.length}.

## У чому я не впевнений: рядки

${doubtful.map((r) => `- **\`${r.id}\`**: ${r.uncertain}`).join("\n")}

## У чому я не впевнений: загальні правила

- **Зірочка біля «Кількість балів*».** Виноски до неї на сторінках 3–5 немає. Варто запитати у відділі стипендіального забезпечення, що вона означає.
- **Іменні стипендії.** Наказ про них не говорить. Режим «без стелі, весь період навчання, лише опубліковані» взято з ТЗ проєкту, а не з наказу. Стипендії ВРУ й КМУ поки рахуються так само.
- **«Прийнято до друку» у звичайному режимі.** Наказ каже «Публікація статті» й не згадує прийнятих до друку. Зарахування таких робіт для академічної стипендії теж взято з ТЗ.
- **Дублікати.** Той самий захід, внесений двічі (однакова назва й дата в одній категорії), рахується раз, за вищим балом. Наказ цього прямо не описує.
- **Фіналіст всеукраїнського змагання: 50.** Це стільки ж, як за III місце. Так справді стоїть у наказі.

## Звідки взято загальні параметри

- Стеля 100, формула \`R = 0,95 × середній бал + 0,05 × Σb\` і період «поточний семестр»: п. 3.6 Правил, наказ № НОД/532/24 від 08.07.2024 ([PDF на dsr.kpi.ua](https://dsr.kpi.ua/wp-content/uploads/2024/12/%D0%9D%D0%B0%D0%BA%D0%B0%D0%B7-%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B4%D0%BE%D0%B4%D0%B0%D1%82%D0%BE%D0%BA-2024.pdf)). Наказ 2026 року замінює лише Додаток 1, решту пунктів залишає без змін.
- Строк подання документів: за тиждень до початку сесії (п. 3.7 тих самих Правил).
`;
writeFileSync("docs/rules-audit.md", md);
console.log(`${pack.rules.length} rows, ${doubtful.length} flagged`);
