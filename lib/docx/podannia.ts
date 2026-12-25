/** The application form, section by section, in the order of docs/source/Zrazok_podannia.doc. */
import { AlignmentType, Document, LevelFormat, Packer, Paragraph, TextRun } from "docx";
import { calculate, findRule } from "@/lib/rules/engine";
import type { Mode, RulePack, SectionId } from "@/lib/rules/schema";
import type { Achievement, StudentProfile } from "@/lib/types";

export function sectionOf(pack: RulePack, a: Achievement): SectionId | null {
  const rule = findRule(pack, a.ruleId);
  if (!rule) return null;
  const section = typeof rule.section === "string" ? rule.section : a.result ? rule.section[a.result] : undefined;
  if (rule.canBeOlympiad && a.isOlympiad) {
    if (rule.attributes.level === "international") return "intl_olympiads";
    if (rule.attributes.level === "national") return "national_olympiads";
  }
  return section ?? null;
}

/** Items that belong in the form: counted ones, plus those that only ran into a ceiling. */
export function applicationItems(profile: StudentProfile, pack: RulePack, mode: Mode): Achievement[] {
  const result = calculate(profile, pack, mode);
  const ok = new Set(result.items.filter((i) => i.counted || i.code === "cap_reached").map((i) => i.achievementId));
  return profile.achievements.filter((a) => ok.has(a.id)).sort((x, y) => (x.date ?? "").localeCompare(y.date ?? ""));
}

const uaDate = (iso: string) => iso.split("-").reverse().join(".");

export function describeItem(pack: RulePack, a: Achievement): string {
  const rule = findRule(pack, a.ruleId);
  const parts = [a.title.trim() || rule?.label.uk || ""];
  if (a.organizer) parts.push(a.organizer);
  if (a.date) parts.push(uaDate(a.date));
  if (a.result && pack.resultLabels[a.result]) parts.push(pack.resultLabels[a.result].uk);
  if (rule?.isPublication && a.publicationStatus === "accepted") parts.push("прийнято до друку");
  if (rule?.id === "ip_copyright") parts.push("авторське право");
  if (a.link) parts.push(a.link);
  return parts.join(", ");
}

const TOP: { id: SectionId; title: string }[] = [
  { id: "intl_olympiads", title: "Участь у Міжнародних олімпіадах (назва, дата проведення і призове місце, якщо є):" },
  { id: "contests", title: "Участь у наукових конкурсах або проектах міжнародного, всеукраїнського або загальноуніверситетського рівня (назва, дата проведення і призове місце, якщо є):" },
  { id: "national_olympiads", title: "Участь у Всеукраїнських олімпіадах (назва, дата проведення і призове місце, якщо є):" },
];
const SCIENCE: { id: SectionId; title: string }[] = [
  { id: "articles_scopus", title: "публікація статті у виданнях, що входять у міжнародні наукометричні бази даних Scopus, Web of Science (посилання на публікацію або копія видання):" },
  { id: "articles_national", title: "публікація статті у наукових виданнях, включених до переліку наукових фахових видань України (посилання на публікацію або копія видання):" },
  { id: "patent_applications", title: "наявність заявки на патент на винахід або на корисну модель (копія заявки):" },
  { id: "patents", title: "наявність патентних розробок на винахід або на корисну модель (копія патента на винахід або патента на корисну модель):" },
  { id: "conf_scopus", title: "доповідь на конференції із публікацією матеріалів в міжнародних наукометричних базах даних Scopus, Web of Science (посилання на матеріали конференції):" },
  { id: "conf_ojs", title: "доповідь на конференції із публікацією матеріалів зареєстрованих на платформі OJS (посилання на матеріали конференції):" },
];

const EMPTY = "—";

export function buildApplication(profile: StudentProfile, pack: RulePack, mode: Mode): Document {
  const items = applicationItems(profile, pack, mode);
  const inSection = (id: SectionId) => items.filter((a) => sectionOf(pack, a) === id).map((a) => describeItem(pack, a));

  const body: Paragraph[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: "ПОДАННЯ", bold: true })] }),
  ];
  const field = (label: string, value: string) => body.push(new Paragraph({ children: [new TextRun(`${label} `), new TextRun({ text: value || "____________________", bold: Boolean(value) })] }));
  field("ПІБ", profile.name);
  field("Факультет/інститут, курс, група", [profile.faculty, profile.year && `${profile.year} курс`, profile.group].filter(Boolean).join(", "));
  field("Контактний номер телефону:", profile.phone);
  field("Електронна адреса:", profile.email);
  field("Рейтинг успішності (за результатами останньої сесії):", profile.averageGrade === null ? "" : String(profile.averageGrade).replace(".", ","));

  let instance = 0;
  const list = (reference: "decimalItems" | "letterItems", id: SectionId) => {
    instance++;
    const lines = inSection(id);
    for (const text of lines.length ? lines : [EMPTY]) {
      body.push(new Paragraph({ numbering: { reference, level: 0, instance }, children: [new TextRun(text)] }));
    }
  };
  for (const s of TOP) {
    body.push(new Paragraph({ numbering: { reference: "roman", level: 0 }, spacing: { before: 120 }, children: [new TextRun(s.title)] }));
    list("decimalItems", s.id);
  }
  body.push(new Paragraph({ numbering: { reference: "roman", level: 0 }, spacing: { before: 120 }, children: [new TextRun("Здобутки у науковій роботі:")] }));
  for (const s of SCIENCE) {
    body.push(new Paragraph({ numbering: { reference: "science", level: 0 }, children: [new TextRun(s.title)] }));
    list("letterItems", s.id);
  }

  const community = inSection("public_life");
  body.push(
    new Paragraph({
      spacing: { before: 240 },
      children: [
        new TextRun("Участь у громадському, культурному, спортивному, волонтерському житті факультету/інституту, університету: "),
        new TextRun(community.length ? `${community.join("; ")}.` : EMPTY),
      ],
    }),
    new Paragraph({ spacing: { before: 360 }, children: [new TextRun({ text: "*Усі документи подаються в електронному вигляді", italics: true })] }),
  );

  const level = (reference: string, format: (typeof LevelFormat)[keyof typeof LevelFormat], text: string, left: number) => ({
    reference,
    levels: [{ level: 0, format, text, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging: 360 } } } }],
  });
  return new Document({
    creator: "Stypendia Copilot",
    title: "Подання",
    styles: { default: { document: { run: { font: "Times New Roman", size: 28 } } } },
    numbering: {
      config: [
        level("roman", LevelFormat.UPPER_ROMAN, "%1.", 567),
        level("science", LevelFormat.DECIMAL, "%1.", 927),
        level("decimalItems", LevelFormat.DECIMAL, "%1.", 1134),
        level("letterItems", LevelFormat.LOWER_LETTER, "%1.", 1494),
      ],
    },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } }, children: body }],
  });
}

export const applicationBlob = (profile: StudentProfile, pack: RulePack, mode: Mode) => Packer.toBlob(buildApplication(profile, pack, mode));
