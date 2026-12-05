import { useLanguage } from "../shared/i18n.jsx";
import { useEffect, useState } from "react";
import { LogOut, ShieldCheck, UserRound, LoaderCircle } from "lucide-react";
import GhnAddressFields from "./GhnAddressFields.jsx";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/$/, "");
const emptyCustomer = (fullName = "") => ({
  full_name: fullName,
  phone: "",
  gender: "undisclosed",
  date_of_birth: "",
  shipping_address: "",
  shipping_province_id: null,
  shipping_province_name: "",
  shipping_ward_code: "",
  shipping_ward_name: "",
  shipping_district_name: "",
  shipping_is_new_to_address: true,
});
function fromProfile(profile, fallbackName = "") {
  return {
    full_name: profile.full_name ?? fallbackName,
    phone: profile.phone ?? "",
    gender: profile.gender || "undisclosed",
    date_of_birth: profile.date_of_birth
      ? String(profile.date_of_birth).slice(0, 10)
      : "",
    shipping_address: profile.shipping_address ?? "",
    shipping_province_id: profile.shipping_province_id ?? null,
    shipping_province_name: profile.shipping_province_name ?? "",
    shipping_ward_code: profile.shipping_ward_code ?? "",
    shipping_ward_name: profile.shipping_ward_name ?? "",
    shipping_district_name: profile.shipping_district_name ?? "",
    shipping_is_new_to_address: profile.shipping_is_new_to_address == null
      ? true
      : Boolean(profile.shipping_is_new_to_address),
  };
}

function Field({ label, children, className = "" }) {
  const { t } = useLanguage();
  return (
    <label className={"profile-field " + className}>
      {t(label)}
      {children}
    </label>
  );
}

function PersonalFields({ value, setValue, token }) {
  const { t } = useLanguage();
  const set = (key, nextValue) =>
    setValue((current) => ({ ...current, [key]: nextValue }));
  return (
    <>
      <Field label={t("Họ và tên")}>
        <input
          maxLength="255"
          value={value.full_name}
          onChange={(event) => set("full_name", event.target.value)}
          required
          placeholder={t("Ví dụ: Nguyễn Văn An")}
        />
      </Field>
      <Field label={t("Số điện thoại")}>
        <input
          type="tel"
          maxLength="20"
          value={value.phone}
          onChange={(event) => set("phone", event.target.value)}
          placeholder="09xx xxx xxx"
        />
      </Field>
      <Field label={t("Giới tính")}>
        <select
          value={value.gender}
          onChange={(event) => set("gender", event.target.value)}
        >
          <option value="undisclosed">
            {t("Không muốn tiết lộ")}
          </option>
          <option value="female">{t("Nữ")}</option>
          <option value="male">{t("Nam")}</option>
          <option value="other">{t("Khác")}</option>
        </select>
      </Field>
      <Field label={t("Ngày sinh")}>
        <input
          type="date"
          value={value.date_of_birth}
          onChange={(event) => set("date_of_birth", event.target.value)}
        />
      </Field>
      <Field
        label={t("Địa chỉ giao hàng")}
        className="profile-field-wide"
      >
        <input
          maxLength="1000"
          value={value.shipping_address}
          onChange={(event) => set("shipping_address", event.target.value)}
          placeholder={t("Số nhà, tên đường")}
        />
      </Field>
      <GhnAddressFields
        value={value}
        setValue={setValue}
        token={token}
        prefix="shipping_"
        profile
      />
    </>
  );
}

function ProfileCard({ title, subtitle, icon, children }) {
  const { t } = useLanguage();
  return (
    <section className="account-card">
      <div className="account-heading">
        <div className="avatar">{icon}</div>
        <div>
          <small className="purple">{t("NHÀ SÁCH MỘC")}</small>
          <h1>{t(title)}</h1>
          <p>{t(subtitle)}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Feedback({ message, error }) {
  const { t } = useLanguage();
  return (
    <>
      {message && <p className="notice">{t(message)}</p>}
      {error && <p className="notice notice-error">{t(error)}</p>}
    </>
  );
}

async function requestProfile(path, token, method = "GET", payload) {
  const response = await fetch(API + path, {
    method,
    headers: {
      ...(payload ? { "Content-Type": "application/json" } : {}),
      Authorization: "Bearer " + token,
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.message ||
        data.error ||
        (method === "GET"
          ? "Không thể tải hồ sơ."
          : "Không thể cập nhật hồ sơ."),
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

function profilePayload(value) {
  return {
    full_name: value.full_name.trim(),
    phone: value.phone.trim() || null,
    gender: value.gender,
    date_of_birth: value.date_of_birth || null,
    shipping_address: value.shipping_address.trim() || null,
    shipping_province_id: value.shipping_province_id || null,
    shipping_province_name: value.shipping_province_name.trim() || null,
    shipping_ward_code: value.shipping_ward_code || null,
    shipping_ward_name: value.shipping_ward_name.trim() || null,
    shipping_district_name: value.shipping_district_name.trim() || null,
    shipping_is_new_to_address: Boolean(value.shipping_is_new_to_address),
  };
}

export function CustomerProfile({ token, user, logout, notify }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(() => emptyCustomer(user.full_name || ""));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    requestProfile("/auth/me/profile", token)
      .then((data) => {
        if (active)
          setValue(
            fromProfile(data.data?.profile || {}, user.full_name || ""),
          );
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 404) {
          setValue(emptyCustomer(user.full_name || ""));
          setMessage(
            "Hồ sơ chưa có dữ liệu. Hãy kiểm tra tên và lưu thông tin của bạn.",
          );
        } else {
          setError(requestError.message);
          if (requestError.status === 401) logout();
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token, user.full_name, logout]);

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      await requestProfile(
        "/auth/me/profile",
        token,
        "PATCH",
        profilePayload(value),
      );
      setMessage(
        "Đã cập nhật hồ sơ thành công.",
      );
      notify(
        "Hồ sơ của bạn đã được cập nhật.",
      );
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 401) logout();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProfileCard
      title={t("Hồ sơ của tôi")}
      subtitle={(user.full_name || "") + " · " + (user.email || "")}
      icon={<UserRound />}
    >
      <p className="api-note">
        {
          t("Email đăng nhập của bạn không thể đổi tại đây. Bạn có thể cập nhật tên, số điện thoại, ngày sinh và địa chỉ giao hàng.")
        }
      </p>
      <Feedback message={t(message)} error={t(error)} />
      {loading ? (
        <p className="notice">
          <LoaderCircle size={14} className="spin" />{" "}
          {t("Đang tải hồ sơ...")}
        </p>
      ) : (
        <form className="profile-form" onSubmit={submit}>
          <PersonalFields value={value} setValue={setValue} token={token} />
          <div className="profile-actions">
            <button className="primary" disabled={busy}>
              {busy ? t("Đang lưu...") : t("Lưu hồ sơ")}
            </button>
            <button type="button" className="secondary" onClick={logout}>
              <LogOut size={15} /> {t("Đăng xuất")}
            </button>
          </div>
        </form>
      )}
    </ProfileCard>
  );
}

export function AdminProfileEditor({ token, notify }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [value, setValue] = useState(emptyCustomer);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setCustomer(null);
    setLoading(true);
    try {
      const { data } = await requestProfile(
        "/admin/users/profile?" + new URLSearchParams({ email: email.trim() }),
        token,
      );
      setValue(fromProfile(data.profile));
      setCustomer({ id: data.profile.user_id, email: data.email });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      await requestProfile(
        "/admin/users/" + encodeURIComponent(customer.id) + "/profile",
        token,
        "PATCH",
        profilePayload(value),
      );
      setMessage("Đã cập nhật hồ sơ khách hàng.");
      notify(
        "Đã cập nhật hồ sơ khách hàng.",
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProfileCard
      title={t("Sửa hồ sơ khách hàng")}
      subtitle={t("Tìm hồ sơ theo email đăng nhập của khách hàng.")}
      icon={<ShieldCheck />}
    >
      <p className="api-note">
        {
          t("Admin có thể cập nhật thông tin cá nhân và địa chỉ giao hàng.")
        }
      </p>
      <Feedback message={t(message)} error={t(error)} />
      <form className="profile-form" onSubmit={load}>
        <Field label={t("Email đăng nhập của khách hàng")}>
          <input
            type="email"
            maxLength={254}
            autoComplete="off"
            value={email}
            disabled={loading || busy}
            onChange={(event) => {
              setEmail(event.target.value);
              setCustomer(null);
              setMessage("");
              setError("");
            }}
            required
            placeholder="khachhang@example.com"
          />
        </Field>
        <div className="profile-actions">
          <button className="primary" disabled={loading || busy || !email.trim()}>
            {loading ? t("Đang tải...") : t("Tìm hồ sơ")}
          </button>
        </div>
      </form>
      {customer && (
        <form className="profile-form" onSubmit={submit}>
          <p className="api-note col-span-full">{t("Đang sửa hồ sơ của {email}", { email: customer.email })}</p>
          <PersonalFields value={value} setValue={setValue} token={token} />
          <div className="profile-actions">
            <button className="primary" disabled={busy}>
              {busy
                ? t("Đang cập nhật...")
                : t("Cập nhật hồ sơ")}
            </button>
          </div>
        </form>
      )}
    </ProfileCard>
  );
}
