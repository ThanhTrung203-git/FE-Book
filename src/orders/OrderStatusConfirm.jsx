import { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import { useLanguage } from "../shared/i18n.jsx";

export default function OrderStatusConfirm({ change, labels, onClose, sandbox }) {
  const { t } = useLanguage();
  const { rows, status, correction, submit } = change;
  const dialog = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const cancel = status === "cancelled";
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function confirm(event) {
    event.preventDefault();
    if (pending.current || (correction && reason.trim().length < 5)) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      await submit(correction ? reason.trim() : undefined);
      onClose();
    } catch (err) {
      setError(err.message);
      pending.current = false;
      setSaving(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="status-confirm-title"
    className="m-auto w-[min(460px,92vw)] max-h-[90dvh] rounded-2xl border-0 bg-(--theme-surface) p-6 text-(--theme-text) shadow-xl backdrop:bg-black/45"
    onCancel={event => { event.preventDefault(); if (!pending.current) onClose(); }}>
    <form className="grid gap-4 text-sm" onSubmit={confirm}>
      <h2 id="status-confirm-title" className="m-0 flex items-center gap-2 text-xl">
        <ShieldCheck className="text-(--theme-accent)" />
        {t(correction ? "Điều chỉnh trạng thái" : cancel ? "Xác nhận hủy đơn" : "Xác nhận chuyển trạng thái")}
      </h2>
      {rows.length > 1 && <b>{t("Đã chọn {count}", { count: rows.length })}</b>}
      <div className="grid max-h-[30vh] gap-3 overflow-auto rounded-xl bg-(--theme-soft) p-4">
        {rows.map(order => <div key={order.id}>
          <b className="break-all">{order.order_code}</b>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {t(labels[order.status])}<ArrowRight size={16} /><strong>{t(labels[status])}</strong>
          </div>
          {order.ghn_order_code && <small>GHN · {order.ghn_order_code} · {t(order.ghn_status || "chưa cập nhật")}</small>}
        </div>)}
      </div>
      {cancel && <strong>{t("Hủy đơn sẽ hoàn kho và giải phóng ưu đãi. Không thể hoàn tác.")}</strong>}
      {status === "delivered" && rows.some(row => row.payment_method === "cod") && <strong>{t("Xác nhận đã giao sẽ ghi nhận thanh toán COD và khóa điều chỉnh.")}</strong>}
      {rows.some(row => row.ghn_order_code) && <span>{t(sandbox && !correction && ["shipped", "delivered"].includes(status)
        ? "GHN Sandbox cho phép cập nhật đơn trước khi vận đơn chuyển trạng thái. Trạng thái trên GHN vẫn giữ nguyên."
        : "Hệ thống sẽ kiểm tra vận đơn với GHN trước khi lưu.")}</span>}
      {correction && <label className="grid gap-2">
        {t("Lý do điều chỉnh (5–500 ký tự)")}
        <textarea rows={3} required maxLength={500} disabled={saving}
          className="rounded-lg border border-solid border-(--theme-border) bg-(--theme-page) p-3 text-inherit"
          value={reason} onChange={event => setReason(event.target.value)} />
      </label>}
      {error && <div role="alert" className="order-message order-error">{t(error)}</div>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="secondary" disabled={saving} onClick={onClose}>{t("Quay lại")}</button>
        <button type="submit" className="primary" style={cancel ? { background: "#bb3449" } : undefined}
          disabled={saving || (correction && reason.trim().length < 5)}>
          {saving && <LoaderCircle size={16} className="spin" />}
          {t(cancel ? "Xác nhận hủy đơn" : "Xác nhận")}
        </button>
      </div>
    </form>
  </dialog>;
}
