import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";
import { bookFormatLabel } from "../shared/bookFormats.js";
import "./orderReturns.css";

export const RETURN_STATUS = {
  pending: "Chờ duyệt đổi trả",
  approved: "Đã duyệt · Chờ gửi sách",
  shipped: "Khách đã gửi sách",
  received: "Cửa hàng đã nhận sách",
  completed: "Đã xử lý xong",
  rejected: "Đã từ chối",
  cancelled: "Đã hủy yêu cầu",
};
const reasons = {
  damaged: "Sách bị hư hỏng",
  wrong_book: "Giao nhầm sách",
  printing_defect: "Sách lỗi in hoặc thiếu trang",
  other: "Lý do khác",
};
const resolutionLabels = { exchange: "Đổi sách", refund: "Trả sách và hoàn tiền" };
const adminActions = {
  pending: ["approved", "rejected"],
  approved: ["received"],
  shipped: ["received"],
  received: ["completed"],
};
const customerActions = { pending: ["cancelled"], approved: ["shipped"] };
const actionLabels = {
  approved: "Duyệt đổi trả", rejected: "Từ chối", shipped: "Xác nhận đã gửi sách",
  received: "Xác nhận đã nhận sách", completed: "Hoàn tất xử lý", cancelled: "Hủy yêu cầu",
};
const notes = {
  approved: ["Địa chỉ và hướng dẫn gửi sách", 1000],
  rejected: ["Lý do từ chối", 1000],
  shipped: ["Mã vận đơn trả hàng", 80],
};

function ReturnAction({ request, status, onSave, onClose }) {
  const { t } = useLanguage();
  const [note, setNote] = useState("");
  const [restock, setRestock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [label, maxLength] = status === "completed"
    ? [request.resolution === "refund" ? "Mã giao dịch hoàn tiền" : "Mã vận đơn gửi đổi", 120]
    : notes[status] || [];

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ status, note: note.trim(), restock });
      onClose();
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <form className="return-form" onSubmit={submit}>
    <b>{t(actionLabels[status])}</b>
    {status === "completed" && request.resolution === "refund" &&
      <p>{t("Chỉ xác nhận sau khi cửa hàng đã hoàn tiền cho khách.")}</p>}
    {label && <label>{t(label)}
      <textarea required maxLength={maxLength} rows={2} value={note} onChange={event => setNote(event.target.value)} />
    </label>}
    {status === "received" && <label className="return-checkbox">
      <input type="checkbox" checked={restock} onChange={event => setRestock(event.target.checked)} />
      {t("Nhập lại kho nếu sách còn bán được")}
    </label>}
    {error && <p className="order-message order-error" role="alert">{t(error)}</p>}
    <div className="return-buttons">
      <button type="submit" className="primary" disabled={busy || Boolean(label && !note.trim())}>{t("Xác nhận")}</button>
      <button type="button" className="secondary" onClick={onClose} disabled={busy}>{t("Quay lại")}</button>
    </div>
  </form>;
}

function ReturnRequest({ request, path, token, admin, reload }) {
  const { t, money, dateTime } = useLanguage();
  const [action, setAction] = useState("");
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo);
  }, [photo]);

  async function showPhoto() {
    setLoadingPhoto(true);
    setError("");
    try {
      const file = await api(path + "/evidence", { token, responseType: "blob" });
      setPhoto(URL.createObjectURL(file));
    } catch (failure) { setError(failure.message); }
    finally { setLoadingPhoto(false); }
  }

  const actions = (admin ? adminActions : customerActions)[request.status] || [];
  return <article className="return-card">
    <div className="return-card-heading">
      <div><small>#{request.id}{admin && ` · ${request.order_code}`} · {dateTime(request.created_at)}</small>
        <strong>{request.book_title} × {request.quantity}</strong>
        <small>{t(bookFormatLabel(request.book_format))} · {t(resolutionLabels[request.resolution])}</small>
      </div>
      <span className="return-status">{t(RETURN_STATUS[request.status])}</span>
    </div>
    <p><b>{t(reasons[request.reason])}</b> · {request.description}</p>
    {request.resolution === "refund" && <p>{t("Số tiền hoàn cho sách")} <b>{money(request.refund_amount)} · {request.payment_method === "vnpay" ? "VNPAY" : "COD"}</b></p>}
    {request.return_instructions && <p><b>{t("Hướng dẫn gửi sách")}</b><br />{request.return_instructions}</p>}
    {request.tracking_code && <p><b>{t("Mã vận đơn trả hàng")}</b> {request.tracking_code}</p>}
    {request.rejection_reason && <p><b>{t("Lý do từ chối")}</b><br />{request.rejection_reason}</p>}
    {request.completion_reference && <p><b>{t(request.resolution === "refund" ? "Mã giao dịch hoàn tiền" : "Mã vận đơn gửi đổi")}</b> {request.completion_reference}</p>}
    <div className="return-buttons">
      {request.evidence_type && <button type="button" className="secondary" disabled={loadingPhoto}
        onClick={() => photo ? setPhoto(null) : showPhoto()}>{t(photo ? "Ẩn ảnh minh chứng" : "Xem ảnh minh chứng")}</button>}
      {!action && actions.map(status => <button type="button" className="secondary" key={status}
        onClick={() => setAction(status)}>{t(actionLabels[status])}</button>)}
    </div>
    {error && <p className="order-message order-error" role="alert">{t(error)}</p>}
    {photo && <img className="return-evidence" src={photo} alt={t("Ảnh minh chứng")} />}
    {actions.includes(action) && <ReturnAction key={action} request={request} status={action}
      onClose={() => setAction("")} onSave={async body => {
        await api(path, { token, method: "PATCH", body: JSON.stringify(body) });
        await reload();
      }} />}
  </article>;
}

function CreateReturn({ items, path, token, reload }) {
  const { t } = useLanguage();
  const [itemId, setItemId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const item = items.find(row => String(row.id) === itemId) || items[0];

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    const image = payload.get("evidence");
    if (!image.size) payload.delete("evidence");
    if (image.size > 2 * 1024 * 1024) {
      setError("Ảnh minh chứng tối đa 2 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(path, { token, method: "POST", body: payload });
      form.reset();
      setItemId("");
      await reload();
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <form className="return-form" onSubmit={submit}>
    <b>{t("Tạo yêu cầu đổi trả")}</b>
    <label>{t("Sách cần đổi trả")}<select name="item_id" value={item.id}
      onChange={event => setItemId(event.target.value)}>
      {items.map(row => <option key={row.id} value={row.id}>{row.book_title} · {t(bookFormatLabel(row.book_format))}</option>)}
    </select></label>
    <div className="return-fields" key={item.id}>
      <label>{t("Số lượng")}<input name="quantity" type="number" min={1} max={item.available_quantity} defaultValue={1} required /></label>
      <label>{t("Hình thức đổi trả")}<select name="resolution">
        <option value="exchange">{t(resolutionLabels.exchange)}</option>
        {item.book_format === "paper" && <option value="refund">{t(resolutionLabels.refund)}</option>}
      </select></label>
    </div>
    {item.book_format === "combo" && <p>{t("Combo chỉ hỗ trợ đổi bản in.")}</p>}
    <label>{t("Lý do đổi trả")}<select name="reason" defaultValue="" required>
      <option value="" disabled>{t("Chọn lý do")}</option>
      {Object.entries(reasons).map(([key, value]) => <option key={key} value={key}>{t(value)}</option>)}
    </select></label>
    <label>{t("Mô tả tình trạng sách")}<textarea name="description" rows={3} maxLength={1000} required /></label>
    <label>{t("Ảnh minh chứng (không bắt buộc, tối đa 2 MB)")}
      <input type="file" name="evidence" accept="image/jpeg,image/png,image/webp" />
    </label>
    {error && <p className="order-message order-error" role="alert">{t(error)}</p>}
    <button type="submit" className="primary" disabled={busy}>{t("Gửi yêu cầu")}</button>
  </form>;
}

export function CustomerOrderReturns({ order, token }) {
  const { t, dateTime } = useLanguage();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const path = `/orders/${order.id}/returns`;
  const load = useCallback(async signal => {
    setError("");
    try {
      const result = await api(path, { token, signal });
      setData(result.data);
    } catch (failure) { if (!signal?.aborted) setError(failure.message); }
  }, [path, token]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [open, load]);
  if (order.status !== "delivered" && order.ghn_status !== "delivered") return null;
  if (order.requires_shipping === false) return null;

  return <div className="order-returns">
    <button type="button" className="secondary return-button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <RotateCcw size={15} /> {t("Đổi trả sách")}
    </button>
    {open && <div className="return-list">
      {error && <p className="order-message order-error" role="alert">{t(error)}</p>}
      {data?.deadline && <p>{t("Hạn gửi yêu cầu: {deadline}", { deadline: dateTime(data.deadline) })}</p>}
      {data?.requests.map(request => <ReturnRequest request={request} path={`${path}/${request.id}`}
        key={request.id} token={token} reload={load} />)}
      {!!data?.items.length && <CreateReturn items={data.items} path={path} token={token} reload={load} />}
      {data && !data.requests.length && !data.items.length && <p>{t("Đơn này hiện không có sách đủ điều kiện đổi trả.")}</p>}
      {!data && !error && <p role="status">{t("Đang tải yêu cầu đổi trả…")}</p>}
      {data && <button type="button" className="secondary" onClick={() => load()}>{t("Làm mới")}</button>}
    </div>}
  </div>;
}

export function AdminOrderReturns({ token }) {
  const { t } = useLanguage();
  const [scope, setScope] = useState("open");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const path = "/admin/order-returns";
  const load = useCallback(async signal => {
    setError("");
    try {
      const response = await api(`${path}?scope=${scope}&page=${page}`, { token, signal });
      const pages = Math.max(1, Math.ceil(response.meta.total / response.meta.limit));
      if (page > pages) setPage(pages);
      else setResult(response);
    } catch (failure) { if (!signal?.aborted) setError(failure.message); }
  }, [page, scope, token]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const pages = Math.max(1, Math.ceil((result?.meta.total || 0) / (result?.meta.limit || 20)));

  return <div className="return-list">
    <div className="return-buttons">
      <label className="return-filter">{t("Lọc trạng thái")}
        <select value={scope} onChange={event => { setResult(null); setScope(event.target.value); setPage(1); }}>
          <option value="open">{t("Đang xử lý đổi trả")}</option>
          <option value="all">{t("Tất cả yêu cầu đổi trả")}</option>
        </select>
      </label>
      <button type="button" className="secondary" onClick={() => load()}>{t("Làm mới")}</button>
    </div>
    {error && <p className="order-message order-error" role="alert">{t(error)}</p>}
    {!result && !error && <p role="status">{t("Đang tải yêu cầu đổi trả…")}</p>}
    {result && !result.data.length && <p>{t("Không có yêu cầu đổi trả.")}</p>}
    {result?.data.map(request => <ReturnRequest request={request} key={request.id}
      path={`${path}/${request.id}`} token={token} reload={load} admin />)}
    {pages > 1 && <div className="store-pagination"><span>{t("Trang ")}{page} / {pages}</span><div>
      <button aria-label={t("Trang trước")} disabled={page === 1} onClick={() => setPage(value => value - 1)}><ArrowLeft size={16} /></button>
      <button aria-label={t("Trang sau")} disabled={page >= pages} onClick={() => setPage(value => value + 1)}><ArrowRight size={16} /></button>
    </div></div>}
  </div>;
}
