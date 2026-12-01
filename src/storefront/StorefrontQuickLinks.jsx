import { ArrowDown } from "lucide-react";
import { useLanguage } from "../shared/i18n.jsx";
import zaloIcon from "./assets/zalo.png";
import messengerIcon from "./assets/messenger.png";

function getChatUrl(value, hostname) {
  try {
    const url = new URL(value);
    return url.origin === `https://${hostname}` && !url.username && !url.password &&
      /^\/[\w.-]+\/?$/.test(url.pathname) ? url.href : null;
  } catch {
    return null;
  }
}

const zaloUrl = getChatUrl(import.meta.env.VITE_ZALO_URL, "zalo.me");
const messengerUrl = getChatUrl(import.meta.env.VITE_MESSENGER_URL, "m.me");

export default function StorefrontQuickLinks() {
  const { t } = useLanguage();

  return (
    <div className={`mp-quick-links${zaloUrl || messengerUrl ? "" : " mp-quick-links--no-chat"}`}>
      <a className="mp-back-top" href="#top" aria-label={t("Về đầu trang")}>
        <ArrowDown size={18} aria-hidden="true" />
      </a>
      {zaloUrl && (
        <a className="mp-chat-link" href={zaloUrl} target="_blank" rel="noopener noreferrer"
          aria-label={t("Nhắn qua Zalo")} title={t("Nhắn qua Zalo")}>
          <img src={zaloIcon} alt="" width={48} height={48} />
        </a>
      )}
      {messengerUrl && (
        <a className="mp-chat-link" href={messengerUrl} target="_blank" rel="noopener noreferrer"
          aria-label={t("Nhắn qua Messenger")} title={t("Nhắn qua Messenger")}>
          <img src={messengerIcon} alt="" width={48} height={48} />
        </a>
      )}
    </div>
  );
}
