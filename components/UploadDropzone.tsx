"use client";
import { useRef, useState } from "react";
import { nameMatches, type Extraction, type ExtractWarning } from "@/lib/llm/extract";
import { findRule, formatDate } from "@/lib/rules/engine";
import { MAX_FILE_BYTES, MAX_IMAGE_INPUT_BYTES } from "@/lib/upload";
import type { Achievement } from "@/lib/types";
import { newAchievement } from "./AchievementForm";
import { useApp } from "./AppState";

export function useApiError() {
  const { t } = useApp();
  return (code: string) =>
    ({
      no_key: t("ШІ на цьому сервері не налаштовано. Додай досягнення вручну: розрахунок і подання працюють без нього.", "AI is not configured on this server. Add the achievement by hand: scoring and the form work without it."),
      rate_limited: t("Забагато запитів. Спробуй за хвилину.", "Too many requests. Try again in a minute."),
      too_large: t("Файл завеликий: PDF до 4 МБ, зображення до 8 МБ.", "The file is too large: PDF up to 4 MB, images up to 8 MB."),
      bad_type: t("Підтримуються PNG, JPG, WebP і PDF.", "PNG, JPG, WebP and PDF are supported."),
      invalid_output: t("ШІ двічі повернув нечитабельну відповідь. Додай досягнення вручну.", "The AI returned an unusable answer twice. Add the achievement by hand."),
    })[code] ?? t("Не вдалося звернутися до ШІ. Спробуй ще раз або додай вручну.", "Could not reach the AI. Try again or add it by hand.");
}

/** Phone photos are shrunk in the browser: faster upload, and Vercel's body limit is respected. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size < 1_500_000) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.88));
}

interface Proposal {
  x: Extraction;
  fromFile: boolean;
}

export function UploadDropzone({ onConfirm, onCorrect }: { onConfirm: (a: Achievement) => void; onCorrect: (a: Achievement) => void }) {
  const { t, customPack } = useApp();
  const errorText = useApiError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [text, setText] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const send = async (body: { file?: File; text?: string }) => {
    setError(null);
    setProposal(null);
    setBusy(true);
    try {
      const form = new FormData();
      if (body.file) {
        if (body.file.size > (body.file.type.startsWith("image/") ? MAX_IMAGE_INPUT_BYTES : MAX_FILE_BYTES)) throw new Error("too_large");
        form.set("file", await shrink(body.file));
      } else form.set("text", body.text ?? "");
      if (customPack) form.set("pack", JSON.stringify(customPack));
      const res = await fetch("/api/extract", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? (res.status === 413 ? "too_large" : "upstream"));
      setProposal({ x: data as Extraction, fromFile: Boolean(body.file) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "upstream");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const finish = (action: (a: Achievement) => void) => (a: Achievement) => {
    setProposal(null);
    setText("");
    action(a);
  };

  return (
    <div className="space-y-4">
      <div className="panel grid gap-5 md:grid-cols-2">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const file = e.dataTransfer.files[0];
            if (file && !busy) void send({ file });
          }}
          className={`flex min-h-36 flex-col items-center justify-center rounded-md border-2 border-dashed p-4 text-center focus-within:border-accent ${over ? "border-accent bg-accent-soft" : "border-line"}`}
        >
          <span className="font-semibold text-accent">{t("Обери або перетягни файл", "Choose or drop a file")}</span>
          <span className="text-sm text-muted">{t("Сертифікат, диплом чи скриншот: PNG, JPG, WebP, PDF", "Certificate, diploma or screenshot: PNG, JPG, WebP, PDF")}</span>
          <input
            ref={input}
            type="file"
            className="sr-only"
            disabled={busy}
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(e) => e.target.files?.[0] && void send({ file: e.target.files[0] })}
          />
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send({ text });
          }}
        >
          <label>
            {t("Або встав опис статті чи DOI", "Or paste a reference or a DOI")}
            <textarea className="field" rows={3} maxLength={8000} required value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="btn mt-3" disabled={busy}>
            {t("Розібрати текст", "Read the text")}
          </button>
        </form>
      </div>
      <div aria-live="polite">
        {busy && <p className="panel">{t("Читаю документ. Зазвичай це кілька секунд.", "Reading the document. This usually takes a few seconds.")}</p>}
        {error && <p className="rounded-md bg-warn-soft px-4 py-3 text-warn">{errorText(error)}</p>}
        {proposal && <ProposalCard {...proposal} onConfirm={finish(onConfirm)} onCorrect={finish(onCorrect)} onDismiss={() => setProposal(null)} />}
      </div>
    </div>
  );
}

function ProposalCard({ x, fromFile, onConfirm, onCorrect, onDismiss }: Proposal & { onConfirm: (a: Achievement) => void; onCorrect: (a: Achievement) => void; onDismiss: () => void }) {
  const { t, l, pack, profile } = useApp();
  const rule = findRule(pack, x.ruleId);
  const wrongName = nameMatches(profile.name, x.participantName) === false;
  const achievement: Achievement = {
    ...newAchievement(),
    title: x.title,
    organizer: x.organizer ?? undefined,
    date: x.date,
    ruleId: x.ruleId,
    result: x.result,
    publicationStatus: rule?.isPublication ? "published" : undefined,
    // For a pasted reference, the reference itself is the document the order asks for.
    hasDocument: fromFile || Boolean(rule?.isPublication),
    evidence: x.evidence,
    source: "ai",
  };
  const warnings: Record<ExtractWarning, string> = {
    suspicious_instructions: t("У документі є текст, схожий на команди для ШІ. Перевір усе вручну.", "The document contains text that looks like commands to the AI. Check everything by hand."),
    evidence_not_found: t("ШІ не навів точної цитати з документа, тому впевненість знижено.", "The AI gave no exact quote from the document, so confidence is lowered."),
    rule_rejected: t("Запропонований рядок не відповідає таблиці. Обери його вручну.", "The suggested row does not match the table. Choose it by hand."),
    result_needed: t("Вкажи результат: ШІ не знайшов його в документі.", "Set the result: the AI did not find it in the document."),
  };
  const complete = Boolean(rule && x.date && x.title && !x.warnings.includes("result_needed") && !rule.requiresAffiliation);
  const percent = Math.round(x.confidence * 100);
  const facts: [string, string | null | undefined][] = [
    [t("Назва", "Title"), x.title],
    [t("Рядок таблиці", "Table row"), rule && l(rule.label)],
    [t("Результат", "Result"), x.result && l(pack.resultLabels[x.result])],
    [t("Дата", "Date"), x.date && formatDate(x.date)],
    [t("Організатор", "Organiser"), x.organizer],
    [t("Імʼя в документі", "Name in the document"), x.participantName],
  ];
  return (
    <section className="panel space-y-4 border-accent" aria-labelledby="proposal">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="proposal" className="text-xl font-bold">
          {t("Пропозиція ШІ", "AI suggestion")}
        </h2>
        <span className={`tag ${percent >= 70 ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>
          {t("Впевненість", "Confidence")} {percent}%
        </span>
      </div>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[11rem_1fr]">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="mb-2 font-medium break-words sm:mb-0">{v || t("не знайдено", "not found")}</dd>
          </div>
        ))}
      </dl>
      {x.evidence.length > 0 && (
        <div>
          <h3 className="font-semibold">{t("Цитати з документа", "Quotes from the document")}</h3>
          <ul className="mt-1 space-y-1">
            {x.evidence.map((e, i) => (
              <li key={i} className="rounded bg-sunken px-3 py-1.5 break-words">
                «{e}»
              </li>
            ))}
          </ul>
        </div>
      )}
      {(wrongName || x.warnings.length > 0 || x.missingInfo.length > 0) && (
        <ul className="list-disc space-y-1 rounded-md bg-warn-soft py-3 pr-4 pl-8 text-warn">
          {wrongName && <li>{t("Імʼя в документі не збігається з іменем у профілі.", "The name in the document does not match the profile.")}</li>}
          {x.warnings.map((w) => (
            <li key={w}>{warnings[w]}</li>
          ))}
          {x.missingInfo.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        {complete && (
          <button type="button" className="btn btn-primary" onClick={() => onConfirm(achievement)}>
            {t("Підтвердити", "Confirm")}
          </button>
        )}
        <button type="button" className={`btn ${complete ? "" : "btn-primary"}`} onClick={() => onCorrect(achievement)}>
          {complete ? t("Виправити", "Correct") : t("Доповнити вручну", "Complete by hand")}
        </button>
        <button type="button" className="btn-quiet" onClick={onDismiss}>
          {t("Відхилити", "Dismiss")}
        </button>
      </div>
    </section>
  );
}
