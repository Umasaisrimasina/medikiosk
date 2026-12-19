import type { ReactNode } from "react";
import { useLang } from "../../LangContext";
import { t } from "../../i18n/strings";

/** Shared page frame: title, content and the mandatory disclaimer footer. */
export function Page({ title, children }: { title: string; children?: ReactNode }) {
  const { lang } = useLang();
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-10 py-10">
      <h1 className="font-serif text-3xl font-semibold text-ink">{title}</h1>
      <section className="flex-1 rounded-card bg-surface p-8 shadow-card">{children}</section>
      <footer className="text-sm text-text-secondary">{t("disclaimer", lang)}</footer>
    </main>
  );
}
