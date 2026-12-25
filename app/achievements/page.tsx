"use client";
import Link from "next/link";
import { useState } from "react";
import { AchievementCard } from "@/components/AchievementCard";
import { AchievementForm, newAchievement } from "@/components/AchievementForm";
import { useApp } from "@/components/AppState";
import { ScoreStrip } from "@/components/ScoreStrip";
import { UploadDropzone } from "@/components/UploadDropzone";
import type { Achievement } from "@/lib/types";

export default function Achievements() {
  const { profile, result, saveAchievement, removeAchievement, t } = useApp();
  const [editing, setEditing] = useState<Achievement | null>(null);
  const [removed, setRemoved] = useState<Achievement | null>(null);
  const isNew = editing && !profile.achievements.some((a) => a.id === editing.id);
  const form = editing && (
    <AchievementForm
      key={editing.id}
      initial={editing}
      onCancel={() => setEditing(null)}
      onSave={(a) => {
        saveAchievement(a);
        setEditing(null);
      }}
    />
  );
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("Мої досягнення", "My achievements")}</h1>
      <ScoreStrip />
      <UploadDropzone onConfirm={saveAchievement} onCorrect={setEditing} />
      {isNew ? (
        form
      ) : (
        <button type="button" className="btn" onClick={() => setEditing(newAchievement())}>
          {t("Додати вручну", "Add by hand")}
        </button>
      )}
      {removed && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 rounded-md bg-sunken px-4 py-1">
          {t("Видалено", "Deleted")}: {removed.title}
          <button
            type="button"
            className="btn-quiet"
            onClick={() => {
              saveAchievement(removed);
              setRemoved(null);
            }}
          >
            {t("Повернути", "Undo")}
          </button>
        </p>
      )}
      {profile.achievements.length === 0 ? (
        <p className="text-muted">{t("Поки порожньо. Завантаж сертифікат або додай досягнення вручну.", "Nothing here yet. Upload a certificate or add an achievement by hand.")}</p>
      ) : (
        <ul className="space-y-3">
          {profile.achievements.map((a) =>
            editing?.id === a.id ? (
              <li key={a.id}>{form}</li>
            ) : (
              <AchievementCard
                key={a.id}
                a={a}
                item={result.items.find((i) => i.achievementId === a.id)!}
                onEdit={() => setEditing(a)}
                onRemove={() => {
                  setRemoved(a);
                  removeAchievement(a.id);
                }}
              />
            ),
          )}
        </ul>
      )}
      {profile.achievements.length > 0 && (
        <Link href="/results" className="btn btn-primary">
          {t("Далі: результат", "Next: result")}
        </Link>
      )}
    </div>
  );
}
