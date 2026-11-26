import { useEffect, useState } from "react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";

export default function EbookAdminReader({ path, token, pageCount }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [jump, setJump] = useState("1");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api(`${path}?page=${page}`, { token, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ page, content: data.content });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ page, error: error.message });
      });
    return () => controller.abort();
  }, [path, token, page]);

  const current = result?.page === page ? result : null;

  function goTo(number) {
    if (!Number.isInteger(number) || number < 1 || number > pageCount) return;
    setJump(String(number));
    if (number === page) return;
    setResult(null);
    setPage(number);
  }

  return <section aria-label={t("Đọc nội dung Ebook")} className="mt-5 rounded-xl border border-solid border-(--theme-border) p-4 sm:p-6">
    <nav aria-label={t("Điều hướng trang sách")} className="flex flex-wrap items-center gap-3">
      <button type="button" className="secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}>
        {t("Trang trước")}
      </button>
      <strong aria-live="polite">{t("Trang {page} / {total}", { page, total: pageCount })}</strong>
      <button type="button" className="secondary" disabled={page >= pageCount} onClick={() => goTo(page + 1)}>
        {t("Trang sau")}
      </button>
      <form className="flex flex-wrap items-center gap-2 sm:ml-auto" onSubmit={event => {
        event.preventDefault();
        goTo(Number(jump));
      }}>
        <label className="flex items-center gap-2">
          {t("Đến trang số")}
          <input className="w-20 rounded-md border border-solid border-(--theme-border) bg-(--theme-surface) p-2"
            type="number" min="1" max={pageCount} step="1" required value={jump}
            onChange={event => setJump(event.target.value)} />
        </label>
        <button type="submit" className="secondary">{t("Mở trang")}</button>
      </form>
    </nav>
    {!current ? <p role="status">{t("Đang tải…")}</p>
      : current.error ? <p role="alert">{t(current.error)}</p>
      : current.content ? <article className="mx-auto my-6 max-w-[65ch] whitespace-pre-wrap break-words text-[17px] leading-[1.8]">
        {current.content}
      </article>
      : <p>{t("Trang này chưa có nội dung.")}</p>}
  </section>;
}
