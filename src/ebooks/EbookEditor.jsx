import { useEffect, useState } from "react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";
import EbookReader from "./EbookReader.jsx";
import EbookContentEditor from "./EbookContentEditor.jsx";

export default function EbookEditor({ book, token, onClose }) {
  const { t, money } = useLanguage();
  const [edition, setEdition] = useState(null);
  const [fullPrice, setFullPrice] = useState("");
  const [useDefaultPrice, setUseDefaultPrice] = useState(true);
  const [published, setPublished] = useState(false);
  const [comboEnabled, setComboEnabled] = useState(false);
  const [comboOverride, setComboOverride] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [reading, setReading] = useState(false);
  const path = `/admin/ebooks/${book.id}`;
  const suggestedEbook = Math.round(Number(book.price) / 2);
  const suggestedCombo = Math.round(Number(book.price) + Number(fullPrice || suggestedEbook) / 2);
  const pageCount = Number(edition?.page_count) || 0;

  useEffect(() => {
    const controller = new AbortController();
    api(path, { token, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setEdition(data.edition);
      const automatic = !data.edition || Boolean(data.edition.use_default_ebook_price);
      setUseDefaultPrice(automatic);
      setFullPrice(automatic ? Math.round(Number(data.book.price) / 2) : data.edition.full_price);
      setPublished(Boolean(data.edition?.published));
      setComboEnabled(Boolean(data.edition?.combo_enabled));
      setComboOverride(data.edition?.combo_price ?? "");
      setReady(true);
    }).catch(error => {
      if (!controller.signal.aborted) setFeedback({ error: true, message: error.message });
    });
    return () => controller.abort();
  }, [path, token]);

  async function perform(action) {
    setBusy(true);
    setFeedback(null);
    try { await action(); }
    catch (error) { setFeedback({ error: true, message: error.message }); }
    finally { setBusy(false); }
  }

  return <div className="admin-page-panel">
    <section className="admin-page-card rounded-xl bg-(--theme-surface) p-6 text-(--theme-text)">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="mt-0">{t("Quản lý sách điện tử")}</h2><p>{book.title} · {t("Giá sách in")}: {money(book.price)}</p></div>
        <div className="flex flex-wrap gap-2">
          {pageCount > 0 && <button type="button" className="secondary" disabled={busy}
            onClick={() => setReading(open => !open)}>
            {t(reading ? "Quay lại thiết lập" : "Đọc nội dung Ebook")}
          </button>}
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>{t("Đóng")}</button>
        </div>
      </header>
      {feedback && <p role={feedback.error ? "alert" : "status"}>{t(feedback.message)}</p>}
      {Boolean(edition?.is_demo) && <p className="text-(--theme-accent)">{t("Ebook demo · Nội dung giả lập")}</p>}
      {!ready && !feedback && <p>{t("Đang tải…")}</p>}
      {ready && !pageCount && <p>{t("Cuốn này chưa có nội dung Ebook để đọc.")}</p>}
      {reading && <EbookReader mode="admin" book={{ ...book, page_count: pageCount }} token={token} onClose={() => setReading(false)} />}
      {ready && !reading && <form className="grid gap-3" onSubmit={event => {
          event.preventDefault();
          perform(async () => {
            const { data } = await api(path, {
              method: "PUT", token, body: JSON.stringify({
                fullPrice: Number(fullPrice), published,
                useDefaultPrice,
                comboEnabled,
                comboOverride: comboOverride === "" ? null : Number(comboOverride),
              }),
            });
            setEdition(data.edition);
            setFeedback({ message: "Đã lưu thiết lập sách điện tử." });
          });
        }}>
          <div className="flex flex-wrap items-center gap-2">
            <label>{t("Giá Ebook (đ)")} <input type="number" required value={fullPrice} min="5000"
              onChange={event => { setFullPrice(event.target.value); setUseDefaultPrice(false); }} /></label>
            <button type="button" className="secondary" aria-pressed={useDefaultPrice}
              onClick={() => { setFullPrice(suggestedEbook); setUseDefaultPrice(true); }}>
              {t("Dùng giá gợi ý")} · {money(suggestedEbook)}
            </button>
          </div>
          <label><input type="checkbox" checked={published} disabled={busy}
            onChange={event => setPublished(event.target.checked)} /> {t("Mở bán sách điện tử")}</label>
          <label><input type="checkbox" checked={comboEnabled} disabled={busy}
            onChange={event => setComboEnabled(event.target.checked)} /> {t("Bật bán Combo")}</label>
          {(published || comboEnabled) && !Number(edition?.page_count) && <p className="m-0" role="status">
            {t("Phiên bản đã bật sẽ xuất hiện ở cửa hàng khi sách có nội dung đọc.")}
          </p>}
          <label>{t("Giá Combo (đ)")} <input type="number" min="1" value={comboOverride} placeholder={String(suggestedCombo)}
            onChange={event => setComboOverride(event.target.value)} /></label>
          <small>{t("Giá Combo gợi ý: {price}. Để trống để dùng giá gợi ý.", { price: money(suggestedCombo) })}</small>
          <button type="submit" className="primary justify-self-start" disabled={busy}>{t("Lưu thiết lập")}</button>
        </form>}
      {ready && !reading && (edition
        ? <EbookContentEditor path={path} token={token} pageCount={pageCount} busy={busy} perform={perform}
          onSaved={({ pageCount: count, imported, message }) => {
            setEdition(current => ({ ...current, page_count: count, is_demo: imported ? false : current.is_demo }));
            setFeedback({ message });
          }} />
        : <p>{t("Lưu thiết lập sách điện tử để nhập nội dung.")}</p>)}
    </section>
  </div>;
}
