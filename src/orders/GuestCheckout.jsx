import { useEffect, useState } from "react";
import { BadgePercent, BookmarkCheck, PackageCheck, X } from "lucide-react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";
import { guestKey } from "./guestCart.js";

function Benefits() {
  const { t } = useLanguage();
  return <div className="grid gap-3 my-4 text-sm">
    {[
      [BadgePercent, "Dùng mã giảm giá phù hợp với tài khoản."],
      [PackageCheck, "Theo dõi đơn hàng và gửi yêu cầu đổi trả."],
      [BookmarkCheck, "Lưu địa chỉ để đặt nhanh hơn và đọc Ebook đã mua."],
    ].map(([Icon, label]) => <div key={label} className="flex items-center gap-3">
      <Icon className="shrink-0 text-violet-500" size={19} />{t(label)}
    </div>)}
  </div>;
}

export function GuestChoice({ digital, onRegister, onLogin, onContinue, onClose }) {
  const { t } = useLanguage();
  return <div className="order-overlay" onKeyDown={e => e.key === "Escape" && onClose()}>
    <section className="checkout-panel" style={{ maxWidth: 480, paddingBottom: 24 }} role="dialog" aria-modal="true" aria-labelledby="guest-choice">
      <header><div><span className="store-kicker">{t("Đặt hàng")}</span>
        <h2 id="guest-choice">{t(digital ? "Đăng nhập để mua Ebook hoặc Combo" : "Bạn muốn tạo tài khoản không?")}</h2></div>
        <button className="icon" onClick={onClose} aria-label={t("Đóng")}><X /></button>
      </header>
      <Benefits />
      <p className="text-sm">{t(digital ? "Để mua không cần tài khoản, hãy bỏ Ebook và Combo khỏi giỏ hàng." : "Giỏ hàng của bạn sẽ được giữ lại khi đăng ký hoặc đăng nhập.")}</p>
      <div className="grid gap-3 mt-4">
        <button autoFocus className="primary" onClick={onRegister}>{t("Tạo tài khoản")}</button>
        {!digital && <button className="secondary" onClick={onContinue}>{t("Tiếp tục không cần tài khoản")}</button>}
        <button className="link" onClick={onLogin}>{t("Đã có tài khoản? Đăng nhập")}</button>
      </div>
    </section>
  </div>;
}

export function GuestReminder({ phone, onRegister }) {
  const { t } = useLanguage();
  const [previous, setPrevious] = useState(null);
  useEffect(() => {
    if (!/^0(?:[35789]\d{8}|2\d{9})$/.test(phone.replace(/[\s().-]/g, "").replace(/^\+84/, "0"))) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api("/guest-orders/count", { method: "POST", skipAuth: true, signal: controller.signal,
        body: JSON.stringify({ recipient_phone: phone, guest_key: guestKey() }) })
        .then(({ data }) => { if (!controller.signal.aborted) setPrevious({ phone, count: data.count }); })
        .catch(() => {}); // The reminder must never block checkout.
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [phone]);
  if (previous?.phone !== phone || !previous.count) return null;
  return <div className="checkout-full checkout-promotions" role="status">
    <b>{t("Bạn đã đặt {count} đơn không cần tài khoản trên thiết bị này.", { count: previous.count })}</b>
    <Benefits />
    <button type="button" className="secondary" onClick={onRegister}>{t("Tạo tài khoản")}</button>
  </div>;
}

export function GuestReceipt({ receipt, onClose }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState(receipt.status);
  useEffect(() => {
    if (!receipt.returnId) return;
    let active = true, timer, retries = 0;
    async function refresh() {
      try {
        const { data } = await api("/guest-orders/" + receipt.returnId + "/status", {
          method: "POST", skipAuth: true, body: JSON.stringify({ guest_key: guestKey() }),
        });
        if (!active) return;
        setStatus(data.payment_status);
        if (data.payment_status === "unpaid" && retries++ < 5) timer = setTimeout(refresh, 2500);
      } catch { if (active) setStatus("unknown"); }
    }
    refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [receipt.returnId]);
  return <div className="order-overlay">
    <section className="checkout-panel" role="dialog" aria-modal="true" aria-labelledby="guest-result" style={{ maxWidth: 440, paddingBottom: 24 }}>
      <h2 id="guest-result">{t(status === "paid" ? "Đã thanh toán" : status === "cod" ? "Đặt hàng thành công" : "Chưa xác nhận thanh toán")}</h2>
      <p>{t("Mã đơn của bạn")} <b>{receipt.code}</b></p>
      <p>{t("Hãy lưu mã đơn để liên hệ cửa hàng khi cần hỗ trợ.")}</p>
      {receipt.email && <p>{t(receipt.sent ? "Thông tin đơn hàng đã gửi đến email của bạn." : "Chưa gửi được email xác nhận.")}</p>}
      <button autoFocus className="primary" onClick={onClose}>{t("Đóng")}</button>
    </section>
  </div>;
}
