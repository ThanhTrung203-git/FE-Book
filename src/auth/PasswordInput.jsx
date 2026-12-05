import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLanguage } from "../shared/i18n.jsx";

export function PasswordInput(props) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const label = t(visible ? "Ẩn mật khẩu" : "Hiện mật khẩu");

  return <div className="auth-password-field">
    <input {...props} type={visible ? "text" : "password"} />
    <button type="button" className="auth-password-toggle" aria-label={label} title={label}
      aria-controls={props.id} onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
    </button>
  </div>;
}
