import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";

const canRead = (edition, page) => edition.access.some(({ first_page, last_page }) =>
  first_page === null || (page >= first_page && page <= last_page),
);

function EbookDetail({ bookId, token, returnReference, onBack }) {
  const { t, money } = useLanguage();
  const [edition, setEdition] = useState(null);
  const [reading, setReading] = useState(null);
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

  function openPage(page) {
    return perform(async () => {
      const { data } = await api(`${path}/read/${page}`, { method: "PUT", token });
      setReading(data);
      setEdition(current => ({ ...current, last_read: data.page_number }));
    });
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

  const startPage = edition?.last_read ?? (edition?.access[0]?.first_page || 1);
  const fullyOwned = edition?.access.some(item => item.first_page === null);

  return <section className="rounded-xl border border-solid border-(--theme-border) bg-(--theme-surface) p-5 text-(--theme-text)">
    <button type="button" className="secondary" disabled={busy} onClick={onBack}>{t("Tủ sách điện tử")}</button>
    {error && <p role="alert">{t(error)}</p>}
    {message && <p role="status">{t(message)}</p>}
    {!edition && !error && <p>{t("Đang tải…")}</p>}
    {edition && <>
      <h1>{edition.title}</h1>
      {Boolean(edition.is_demo) && <p className="text-(--theme-accent)">{t("Ebook demo · Nội dung giả lập")}</p>}
      {reading ? <>
        <nav aria-label={t("Điều hướng trang sách")} className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="secondary" disabled={busy || reading.page_number <= 1 || !canRead(edition, reading.page_number - 1)}
            onClick={() => openPage(reading.page_number - 1)}>{t("Trang trước")}</button>
          <b>{t("Trang {page} / {total}", { page: reading.page_number, total: edition.page_count })}</b>
          <button type="button" className="secondary" disabled={busy || !canRead(edition, reading.page_number + 1) || reading.page_number >= edition.page_count}
            onClick={() => openPage(reading.page_number + 1)}>{t("Trang sau")}</button>
        </nav>
        <article className="mx-auto my-6 max-w-[65ch] whitespace-pre-wrap break-words text-[17px] leading-[1.8]">{reading.content}</article>
        <button type="button" className="secondary" disabled={busy} onClick={() => setReading(null)}>{t("Quay lại thông tin sách")}</button>
      </> : <>
        {edition.access.length > 0 && <div className="flex flex-wrap gap-2">
          <button type="button" className="primary" disabled={busy} onClick={() => openPage(startPage)}>
            {t(edition.last_read ? "Đọc tiếp" : "Đọc ngay")}
          </button>
          {edition.access.filter(item => item.first_page !== null).map(({ first_page, last_page }) =>
            <button key={first_page} type="button" className="secondary" disabled={busy} onClick={() => openPage(first_page)}>
              {t("Trang {page}", { page: first_page })}{last_page !== first_page ? `–${last_page}` : ""}
            </button>,
          )}
        </div>}
        {edition.pending ? <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="secondary" disabled={busy} onClick={checkPayment}>{t("Kiểm tra thanh toán")}</button>
          {edition.pending.first_page === null && edition.pending.status === "pending" && Number(edition.pending.expires_at_ms) > Date.now() &&
            <button type="button" className="primary" disabled={busy} onClick={buyFullEbook}>{t("Tiếp tục đến VNPAY")}</button>}
          {edition.pending.status === "review" && <p>{t("Giao dịch cần được cửa hàng đối soát.")}</p>}
        </div> : edition.available && !fullyOwned && <div className="mt-5 grid gap-4">
          <button type="button" className="primary justify-self-start" disabled={busy} onClick={buyFullEbook}>
            {t("Mua cả cuốn")} · {money(edition.full_price)}
          </button>
        </div>}
      </>}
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

export default function EbookLibrary({ token, bookId, returnReference, onOpen, onBack }) {
  const { t } = useLanguage();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (bookId) return;
    const controller = new AbortController();
    api("/my/ebooks", { token, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setItems(result.data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [bookId, token]);
  if (bookId) return <EbookDetail key={bookId} bookId={bookId} token={token} returnReference={returnReference} onBack={onBack} />;
  return <section>
    <h1>{t("Tủ sách điện tử")}</h1>
    {error && <p role="alert">{t(error)}</p>}
    {!items && !error && <p>{t("Đang tải…")}</p>}
    {items?.length === 0 && <p>{t("Bạn chưa có sách điện tử trong tủ sách.")}</p>}
    <ul className="grid list-none gap-3 p-0">
      {items?.map(book => <li key={book.book_id}>
        <button type="button" className="secondary flex items-center gap-3 text-left" onClick={() => onOpen(book.book_id)}>
          {book.cover_url ? <img src={book.cover_url} alt="" className="h-14 w-10 rounded object-cover" /> : <BookOpen size={24} />}
          <span>{book.title}{book.last_read && <small className="mt-1 block">{t("Trang đọc gần nhất: {page}", { page: book.last_read })}</small>}</span>
        </button>
      </li>)}
    </ul>
  </section>;
}
