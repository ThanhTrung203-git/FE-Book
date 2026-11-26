import { useEffect, useRef, useState } from "react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";

const MAX_PAGES = 10000;
const MAX_PAGE_LENGTH = 40000;
const MAX_EPUB_BYTES = 16 * 1024 * 1024;

export default function EbookContentEditor({ path, token, pageCount, busy, perform, onSaved }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [file, setFile] = useState(null);
  const [replace, setReplace] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const fileInput = useRef(null);
  const lastPage = Math.min(pageCount + 1, MAX_PAGES);
  const current = result?.page === page ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    api(`${path}?page=${page}`, { token, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ page, content: data.content ?? "" });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ page, error: error.message });
      });
    return () => controller.abort();
  }, [path, token, page, refresh]);

  function changePage(number) {
    if (number === page) return;
    setResult(null);
    setPage(number);
  }

  function savePage(event) {
    event.preventDefault();
    const content = current?.content?.trim();
    if (!content || busy) return;
    perform(async () => {
      await api(`${path}/pages/${page}`, { method: "PUT", token, body: JSON.stringify({ content }) });
      setResult({ page, content });
      onSaved({ pageCount: Math.max(page, pageCount), message: "Đã lưu nội dung trang." });
    });
  }

  function importEpub(event) {
    event.preventDefault();
    if (!file || busy || (pageCount > 0 && !replace)) return;
    perform(async () => {
      if (file.size > MAX_EPUB_BYTES) throw new Error("File EPUB tối đa 16 MB.");
      const form = new FormData();
      form.append("file", file);
      form.append("replace", String(replace));
      form.append("expectedPageCount", String(pageCount));
      const { data } = await api(`${path}/import-epub`, { method: "POST", token, body: form });
      onSaved({ pageCount: Number(data.page_count), imported: true, message: "Đã nhập Ebook từ file EPUB." });
      setPage(1);
      setResult(null);
      setRefresh(value => value + 1);
      setFile(null);
      setReplace(false);
      if (fileInput.current) fileInput.current.value = "";
    });
  }

  return <div className="mt-6 grid gap-6">
    <section className="rounded-xl border border-solid border-(--theme-border) p-4">
      <h3 className="mt-0">{t("Nhập cả cuốn từ EPUB")}</h3>
      <p>{t("Chọn EPUB dạng văn bản, tối đa 16 MB. Hệ thống nhập theo thứ tự chương và tự chia trang đọc.")}</p>
      <form className="grid gap-3" onSubmit={importEpub}>
        <label className="grid justify-items-start gap-2">
          {t("File bản thảo EPUB")}
          <input ref={fileInput} type="file" accept=".epub,application/epub+zip" required disabled={busy}
            onChange={event => setFile(event.target.files?.[0] ?? null)} />
        </label>
        {pageCount > 0 && <label className="flex items-center gap-2">
          <input type="checkbox" checked={replace} disabled={busy} onChange={event => setReplace(event.target.checked)} />
          {t("Thay thế toàn bộ nội dung Ebook hiện có")}
        </label>}
        <button type="submit" className="primary justify-self-start" disabled={busy || !file || (pageCount > 0 && !replace)}>
          {t("Nhập EPUB")}
        </button>
      </form>
    </section>
    <section className="rounded-xl border border-solid border-(--theme-border) p-4">
      <h3 className="mt-0">{t("Nhập nội dung từng trang")}</h3>
      <form className="grid gap-3" onSubmit={savePage}>
        <label className="flex flex-wrap items-center gap-2">
          {t("Chọn trang")}
          <select value={page} disabled={busy} onChange={event => changePage(Number(event.target.value))}>
            {Array.from({ length: lastPage }, (_, index) => index + 1).map(number =>
              <option key={number} value={number}>
                {number > pageCount ? t("Thêm trang {page}", { page: number }) : t("Trang {page}", { page: number })}
              </option>,
            )}
          </select>
        </label>
        {!current && <p role="status">{t("Đang tải…")}</p>}
        {current?.error && <p role="alert">{t(current.error)}</p>}
        <label className="grid gap-2">
          {t("Nội dung trang")}
          <textarea className="w-full resize-y rounded-lg border border-solid border-(--theme-border) bg-(--theme-surface) p-3"
            rows={10} required maxLength={MAX_PAGE_LENGTH} value={current?.content ?? ""}
            disabled={busy || !current || Boolean(current.error)}
            onChange={event => setResult({ page, content: event.target.value })} />
        </label>
        <button type="submit" className="primary justify-self-start" disabled={busy || !current?.content?.trim()}>
          {t("Lưu nội dung trang")}
        </button>
      </form>
    </section>
  </div>;
}
