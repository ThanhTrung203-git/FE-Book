import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { api } from "../shared/api.js";
import { useLanguage } from "../shared/i18n.jsx";
import { PasswordInput } from "./PasswordInput.jsx";

export function PasswordResetForm({ initialEmail, onDone, onBack }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState(initialEmail);
  const [step, setStep] = useState("request");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const confirming = step === "confirm";

  useEffect(() => {
    if (!resendAt) return;
    const timer = setTimeout(() => setResendAt(0), Math.max(0, resendAt - Date.now()));
    return () => clearTimeout(timer);
  }, [resendAt]);

  async function requestCode() {
    const result = await api("/auth/password-reset/request", {
      method: "POST", skipAuth: true, body: JSON.stringify({ email: email.trim() }),
    });
    setMessage(result.message);
    setResendAt(Date.now() + 60_000);
    setStep("confirm");
  }

  async function run(action) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  function submit(event) {
    event.preventDefault();
    if (!confirming) return run(requestCode);
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    if (password !== form.get("confirm-password")) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }
    if (!password.trim() || new TextEncoder().encode(password).length > 72) {
      setError("Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte UTF-8.");
      return;
    }
    return run(async () => {
      await api("/auth/password-reset/confirm", {
        method: "POST", skipAuth: true,
        body: JSON.stringify({ email: email.trim(), otp: form.get("otp"), password }),
      });
      onDone(email.trim());
    });
  }

  return <>
    <p>{t(confirming ? "Nhập mã trong email và đặt mật khẩu mới." : "Nhập email đăng nhập để nhận mã đặt lại mật khẩu.")}</p>
    <form onSubmit={submit}>
      <label htmlFor="reset-email">{t("Địa chỉ email")}</label>
      <input id="reset-email" type="email" autoComplete="username" maxLength={254} required
        value={email} readOnly={confirming || busy} onChange={event => setEmail(event.target.value)} />
      {confirming && <>
        <label htmlFor="reset-otp">{t("Mã OTP")}</label>
        <input id="reset-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
          maxLength={6} placeholder={t("Nhập mã 6 chữ số")} required />
        <label htmlFor="reset-password">{t("Mật khẩu mới")}</label>
        <PasswordInput id="reset-password" name="password" autoComplete="new-password"
          minLength={8} maxLength={72} placeholder={t("Tối thiểu 8 ký tự")} required />
        <label htmlFor="reset-confirm-password">{t("Nhập lại mật khẩu mới")}</label>
        <PasswordInput id="reset-confirm-password" name="confirm-password" autoComplete="new-password"
          minLength={8} maxLength={72} required />
      </>}
      {error && <p className="error" role="alert"><TriangleAlert size={15} aria-hidden="true" />{t(error)}</p>}
      {message && <p className="notice" role="status">{t(message)}</p>}
      <button className="primary wide" disabled={busy}>
        {t(busy ? "Đang xử lý…" : confirming ? "Đặt lại mật khẩu" : "Gửi mã xác minh")}
      </button>
      {confirming && <button className="secondary wide" type="button" disabled={busy || Boolean(resendAt)}
        onClick={() => run(requestCode)}>{t(resendAt ? "Gửi lại mã sau 60 giây" : "Gửi lại mã OTP")}</button>}
    </form>
    <div className="auth-links">
      {confirming && <button type="button" disabled={busy} onClick={() => {
        setStep("request");
        setError("");
        setMessage("");
      }}>{t("Đổi email")}</button>}
      <button type="button" onClick={onBack} disabled={busy}>{t("Quay lại đăng nhập")}</button>
    </div>
  </>;
}
