import EbookReader from "./EbookReader.jsx";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Bookmark, LibraryBig } from "lucide-react";
import "./library.css";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";

const canRead = (edition, page) => edition.access.some(({ first_page, last_page }) =>
  first_page === null || (page >= first_page && page <= last_page),
);

function EbookDetail({ bookId, token, returnReference, onBack }) {
  const { t, money } = useLanguage();
  const [edition, setEdition] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const path = `/my/ebooks/${bookId}`;

  useEffect(() => {
    const controller = new AbortController();
    const options = { token, signal: controller.signal };
    async function load() {
      if (returnReference) {
        try {
          const result = await api(`${path}/purchases/${encodeURIComponent(returnReference)}/check`, { ...options, method: "POST" });
          if (!controller.signal.aborted) setMessage(paymentMessage(result.data.status));
        } catch (err) {
          if (!controller.signal.aborted) setError(err.message);
        }
      }
      const result = await api(path, options);
      if (controller.signal.aborted) return;
      setEdition(result.data);
      const params = new URL(window.location.href);
      if (returnReference && params.searchParams.get("reference") === returnReference) {
        ["payment", "ebook_id", "reference", "result"].forEach(key => params.searchParams.delete(key));
        window.history.replaceState(window.history.state, "", params);
      }
    }
    load().catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [path, token, returnReference]);

  async function perform(action) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function buyFullEbook() {
    return perform(async () => {
      const { data } = await api(`${path}/purchases`, {
        method: "POST", token,
      });
      window.location.assign(data.url);
    });
  }

  function checkPayment() {
    return perform(async () => {
      const { data } = await api(`${path}/purchases/${edition.pending.reference}/check`, { method: "POST", token });
      setMessage(paymentMessage(data.status));
      setEdition((await api(path, { token })).data);
    });
  }

  if (edition?.access.length && edition.page_count > 0) {
    const saved = Number(edition.last_read);
    const first = Math.min(...edition.access.map(range => range.first_page ?? 1));
    const start = saved > 0 && saved <= edition.page_count && canRead(edition, saved) ? saved : first;
    return <EbookReader mode="owned" book={edition} token={token} initialPage={start} onClose={onBack} />;
  }
  if (!edition && !error) return <p role="status">{t("Đang tải…")}</p>;

  return <section className="rounded-xl border border-solid border-(--theme-border) bg-(--theme-surface) p-5 text-(--theme-text)">
    <button type="button" className="secondary" disabled={busy} onClick={onBack}>{t("Tủ sách điện tử")}</button>
    {error && <p role="alert">{t(error)}</p>}
    {message && <p role="status">{t(message)}</p>}
    {edition && <>
      <h1>{edition.title}</h1>
      {Boolean(edition.is_demo) && <p className="text-(--theme-accent)">{t("Ebook demo · Nội dung giả lập")}</p>}
        {!edition.page_count && <p>{t("Cuốn này chưa có nội dung Ebook để đọc.")}</p>}
        {edition.pending ? <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="secondary" disabled={busy} onClick={checkPayment}>{t("Kiểm tra thanh toán")}</button>
          {edition.pending.first_page === null && edition.pending.status === "pending" && Number(edition.pending.expires_at_ms) > Date.now() &&
            <button type="button" className="primary" disabled={busy} onClick={buyFullEbook}>{t("Tiếp tục đến VNPAY")}</button>}
          {edition.pending.status === "review" && <p>{t("Giao dịch cần được cửa hàng đối soát.")}</p>}
        </div> : edition.available && !edition.access.length && <div className="mt-5 grid gap-4">
          <button type="button" className="primary justify-self-start" disabled={busy} onClick={buyFullEbook}>
            {t("Mua cả cuốn")} · {money(edition.full_price)}
          </button>
        </div>}
    </>}
  </section>;
}

function paymentMessage(status) {
  return ({
    paid: "Thanh toán thành công. Bạn có thể đọc sách ngay.",
    failed: "Thanh toán chưa thành công. Bạn có thể thanh toán lại.",
    expired: "Liên kết đã hết hạn. Bạn có thể thanh toán lại.",
    review: "Giao dịch cần được cửa hàng đối soát.",
  })[status] || "VNPAY chưa xác nhận kết quả. Vui lòng kiểm tra lại sau.";
}

function ShelfBook({ book, onOpen }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const total = Number(book.page_count);
  const saved = Number(book.last_read);
  const last = saved > 0 && (!total || saved <= total) ? saved : 0;
  const page = last || 1;
  const pending = Number(book.can_read) === 0;
  return <li>
    <button className="shelf-book" type="button" onClick={() => onOpen(book.book_id)}>
      <span className="shelf-cover">
        {book.cover_url && !failed
          ? <img src={book.cover_url} alt="" loading="lazy" onError={() => setFailed(true)} />
          : <span className="shelf-fallback"><BookOpen size={42} />{book.title}</span>}
        {last > 0 && <Bookmark className="shelf-mark" fill="currentColor" size={32} />}
      </span>
      <span className="shelf-copy">
        <strong>{book.title}</strong>
        {book.authors && <span className="shelf-authors">{book.authors}</span>}
        <span className="shelf-progress">
          <span>{pending ? t("Chờ thanh toán") : total > 0
            ? t("Trang {page} / {total}", { page, total })
            : t("Trang {page}", { page })}</span>
          {!pending && total > 0 && <progress value={page} max={total} aria-label={t("Tiến độ đọc")} />}
        </span>
        <span className="shelf-action">{t(pending ? "Kiểm tra thanh toán" : last ? "Đọc tiếp" : "Đọc ngay")}<ArrowRight size={18} /></span>
      </span>
    </button>
  </li>;
}

export default function EbookLibrary({ token, bookId, returnReference, onOpen, onBack }) {
  const { t } = useLanguage();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (bookId) return;
    setError("");
    const controller = new AbortController();
    api("/my/ebooks", { token, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setItems(result.data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [bookId, token]);
  if (bookId) return <EbookDetail key={bookId} bookId={bookId} token={token} returnReference={returnReference} onBack={onBack} />;
  return <section className="ebook-shelf">
    <div className="shelf-heading">
      <LibraryBig size={29} />
      <h1>{t("Tủ sách điện tử")}</h1>
      {items && <span>{t("{count} cuốn", { count: items.length })}</span>}
    </div>
    {error && <p role="alert">{t(error)}</p>}
    {!items && !error && <p>{t("Đang tải…")}</p>}
    {items?.length === 0 && <p>{t("Bạn chưa có sách điện tử trong tủ sách.")}</p>}
    <ul>
      {items?.map(book => <ShelfBook key={book.book_id} book={book} onOpen={onOpen} />)}
    </ul>
  </section>;
}
