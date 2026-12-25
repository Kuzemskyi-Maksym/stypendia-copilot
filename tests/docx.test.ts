import { Packer } from "docx";
import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import demo from "@/data/demo-student.json";
import { applicationItems, buildApplication, sectionOf } from "@/lib/docx/podannia";
import { kpi2026 as pack } from "@/lib/rules/pack";
import { profileSchema, type Achievement } from "@/lib/types";

const profile = profileSchema.parse(demo);

/** Minimal zip reader: enough to get one entry out of a .docx. */
function unzip(zip: Buffer, name: string): string {
  let at = zip.indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
  while (at >= 0) {
    const nameLength = zip.readUInt16LE(at + 28);
    const next = at + 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    if (zip.toString("utf8", at + 46, at + 46 + nameLength) === name) {
      const local = zip.readUInt32LE(at + 42);
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
      return (zip.readUInt16LE(at + 10) === 8 ? inflateRawSync(data) : data).toString("utf8");
    }
    at = zip.readUInt32LE(next) === 0x02014b50 ? next : -1;
  }
  throw new Error(`${name} not found`);
}
const textOf = async (p = profile, mode: "regular" | "presidential" = "presidential") =>
  unzip(await Packer.toBuffer(buildApplication(p, pack, mode)), "word/document.xml").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("application form", () => {
  it("keeps the section order of the KPI sample", async () => {
    const text = await textOf();
    const order = ["ПОДАННЯ", "ПІБ", "Факультет/інститут, курс, група", "Контактний номер телефону", "Електронна адреса", "Рейтинг успішності", "Міжнародних олімпіадах", "наукових конкурсах або проектах", "Всеукраїнських олімпіадах", "Здобутки у науковій роботі", "публікація статті у виданнях", "наукових фахових видань", "заявки на патент", "патентних розробок", "наукометричних базах даних", "платформі OJS", "Участь у громадському", "*Усі документи"];
    const positions = order.map((s) => text.indexOf(s));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
  it("puts achievements into the right sections", async () => {
    const text = await textOf();
    const between = (a: string, b: string) => text.slice(text.indexOf(a), text.indexOf(b));
    expect(between("Всеукраїнських олімпіадах", "Здобутки")).toContain("Всеукраїнська олімпіада з програмування");
    expect(between("заявки на патент", "патентних розробок")).toContain("Пристрій для балансування");
    expect(text.slice(text.indexOf("Участь у громадському"))).toContain("Гурток робототехніки");
  });
  it("leaves out what the engine did not count", async () => {
    expect(await textOf()).not.toContain("Example Global Hackathon");
    expect(applicationItems(profile, pack, "regular").map((a) => a.id)).toEqual(["d4", "d3", "d2", "d1"]);
  });
  it("works for an empty profile", async () => {
    expect(await textOf({ ...profile, name: "", averageGrade: null, achievements: [] })).toContain("ПОДАННЯ");
  });
  it("finds a section for every rule and result", () => {
    for (const rule of pack.rules) {
      const results = rule.scoring.type === "byResult" ? Object.keys(rule.scoring.points) : [undefined];
      for (const result of results) expect(sectionOf(pack, { ruleId: rule.id, result } as Achievement)).not.toBeNull();
    }
  });
});
