import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Maximize, Minimize, Minus, Moon, Plus, Sun } from "lucide-react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";
import "./reader.css";

function Tool({ label, children, ...props }) {
  return <button type="button" title={label} aria-label={label} {...props}>{children}</button>;
}

export default function EbookReader({ book, token, mode, initialPage = 1, onClose, onChoose }) {
  const { t } = useLanguage();
  const dialog = useRef(null);
  const scroll = useRef(null);
  const touch = useRef(null);
  const preview = mode === "preview";
  const bookId = book.book_id ?? book.id;
  const total = Number(book.page_count);
  const last = preview ? book.preview_pages : total;
  const [page, setPage] = useState(initialPage);
  const [jump, setJump] = useState(String(initialPage));
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState(() => Math.max(15, Math.min(28, Number(localStorage.getItem("moc-reader-size")) || 19)));
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const [fullscreen, setFullscreen] = useState(false);
  const canRead = number => Number.isInteger(number) && number >= 1 && number <= last &&
    (mode !== "owned" || book.access.some(range => range.first_page === null ||
      (number >= range.first_page && number <= range.last_page)));
  const current = result?.page === page ? result : null;
  const loading = !current;
  const atEnd = preview && page === last && current?.content;

  useEffect(() => {
    const element = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    const alreadyFullscreen = Boolean(document.fullscreenElement);
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (!alreadyFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      element.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const path = preview ? `/ebooks/${bookId}/preview/${page}`
      : mode === "admin" ? `/admin/ebooks/${bookId}?page=${page}` : `/my/ebooks/${bookId}/read/${page}`;
    scroll.current.scrollTop = 0;
    api(path, { method: mode === "owned" ? "PUT" : "GET", token, skipAuth: preview, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setResult({ page, content: data.content });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ page, error: error.message });
      });
    return () => controller.abort();
  }, [bookId, mode, preview, page, token, retry]);

  function go(number) {
    if (loading || !canRead(number)) return;
    setPage(number);
    setJump(String(number));
  }
  function resize(delta) {
    setSize(size + delta);
    localStorage.setItem("moc-reader-size", String(size + delta));
  }
  function handleKey(event) {
    event.stopPropagation();
    if (event.target.tagName === "INPUT" || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") go(page - 1);
    if (event.key === "ArrowRight") go(page + 1);
  }
  return createPortal(<dialog ref={dialog} className="moc-reader" data-paper={dark ? "night" : "day"}
    aria-label={book.title} onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={handleKey}>
    <header>
      <Tool label={t(mode === "owned" ? "Tủ sách điện tử" : "Quay lại thông tin sách")} onClick={onClose}><ArrowLeft /></Tool>
      {book.cover_url && <img src={book.cover_url} alt="" />}
      <div className="reader-title">
        <small>{t(preview ? "Đọc thử" : mode === "admin" ? "Đọc nội dung Ebook" : "Tủ sách điện tử")}</small>
        <strong title={book.title}>{book.title}</strong>
      </div>
      <div className="reader-font">
        <Tool label={t("Giảm cỡ chữ")} disabled={size <= 15} onClick={() => resize(-1)}><Minus /></Tool>
        <span>Aa</span>
        <Tool label={t("Tăng cỡ chữ")} disabled={size >= 28} onClick={() => resize(1)}><Plus /></Tool>
      </div>
      <Tool label={t(dark ? "Nền sáng" : "Nền tối")} onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</Tool>
      {document.fullscreenEnabled && <Tool label={t(fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình")}
        onClick={() => (fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
        {fullscreen ? <Minimize /> : <Maximize />}
      </Tool>}
    </header>
    <div className="reader-scroll" ref={scroll}
      onTouchStart={e => { touch.current = e.touches.length === 1 ? e.touches[0] : null; }}
      onTouchEnd={e => {
        if (!touch.current || window.getSelection()?.toString()) return;
        const dx = e.changedTouches[0].clientX - touch.current.clientX;
        const dy = e.changedTouches[0].clientY - touch.current.clientY;
        if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 2)) go(page + (dx < 0 ? 1 : -1));
      }}>
      <div className="reader-sheet" key={page}>
        <div className="reader-folio"><BookOpen size={17} /> MỘC <i />{t("Trang {page}", { page })}</div>
        {loading ? <p role="status">{t("Đang tải…")}</p> : current.error ?
          <div role="alert">{t(current.error)} <button onClick={() => { setResult(null); setRetry(n => n + 1); }}>{t("Thử tải lại")}</button></div>
          : <article style={{ fontSize: size }}>{current.content || t("Trang này chưa có nội dung.")}</article>}
        {atEnd && <div className="reader-end">
          <strong>{t("Bạn đã đọc hết phần đọc thử.")}</strong>
          <button type="button" onClick={onChoose}>{t("Chọn phiên bản để mua")}</button>
        </div>}
      </div>
    </div>
    <footer>
      <progress max={last} value={page} aria-label={t("Tiến độ đọc")} />
      <span className="reader-info">{preview ? t("Đọc thử {limit} / {total} trang", { limit: last, total }) : t("Trang {page} / {total}", { page, total })}</span>
      <nav aria-label={t("Điều hướng trang sách")}>
        <Tool label={t("Trang đầu")} disabled={loading || page === 1 || !canRead(1)} onClick={() => go(1)}><ChevronsLeft /></Tool>
        <Tool label={t("Trang trước")} disabled={loading || !canRead(page - 1)} onClick={() => go(page - 1)}><ChevronLeft /></Tool>
        <form onSubmit={e => { e.preventDefault(); go(Number(jump)); }}>
          <input type="number" min={1} max={last} required aria-label={t("Đến trang số")} value={jump}
            onChange={e => setJump(e.target.value)} onBlur={() => setJump(String(page))} />
          <span aria-live="polite">/ {last}</span>
        </form>
        <Tool label={t("Trang sau")} disabled={loading || !canRead(page + 1)} onClick={() => go(page + 1)}><ChevronRight /></Tool>
        <Tool label={t("Trang cuối")} disabled={loading || page === last || !canRead(last)} onClick={() => go(last)}><ChevronsRight /></Tool>
      </nav>
      {preview && <button className="reader-buy" onClick={onChoose}>{t("Chọn mua")}</button>}
    </footer>
  </dialog>, document.body);
}
