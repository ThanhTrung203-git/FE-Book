import { useState } from "react";
import { Users, UserRound, UserRoundCheck, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../shared/i18n.jsx";

const groups = [
  { id: "account", label: "Có tài khoản", Icon: UserRoundCheck },
  { id: "guest", label: "Khách vãng lai", Icon: UserRound },
];
const metrics = { orders: "Số đơn", spent: "Tổng chi tiêu", units: "Số sách" };

export default function CustomerRanking({ customers }) {
  const { t, money, dateTime } = useLanguage();
  const [group, setGroup] = useState(null);
  const [sort, setSort] = useState("orders");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(5);
  const buyers = { account: [], guest: [] };
  for (const buyer of customers) buyers[buyer.user_id == null ? "guest" : "account"].push(buyer);
  const active = group ?? (buyers.account.length || !buyers.guest.length ? "account" : "guest");
  const search = query.trim().toLowerCase();
  const ranked = [...buyers[active]].sort((a, b) => b[sort] - a[sort] || b.orders - a.orders || b.spent - a.spent);
  const matches = ranked.map((buyer, index) => ({ ...buyer, rank: index + 1 }))
    .filter(buyer => [buyer.name, buyer.email, buyer.phone].some(value => value?.toLowerCase().includes(search)) || !search);

  return <section className="dashboard-card buyer-ranking">
    <header>
      <h2><Users size={17} />{t("Khách hàng mua nhiều")}</h2>
      <div className="dashboard-chart-toggle">
        {Object.entries(metrics).map(([key, label]) => <button key={key} aria-pressed={sort === key}
          className={sort === key ? "is-active" : ""} onClick={() => { setSort(key); setLimit(5); }}>{t(label)}</button>)}
      </div>
    </header>
    <div className="buyer-groups">
      {groups.map(({ id, label, Icon }) => {
        const list = buyers[id];
        const repeat = list.filter(buyer => buyer.orders >= 2).length;
        return <button key={id} aria-pressed={active === id}
          onClick={() => { setGroup(id); setQuery(""); setLimit(5); }}>
          <strong><Icon size={17} />{t(label)} · {list.length}{active === id && <CheckCircle2 size={16} />}</strong>
          <span>{t("{count} khách mua từ 2 đơn", { count: repeat })}</span>
          <b>{money(list.reduce((sum, buyer) => sum + buyer.spent, 0))}</b>
        </button>;
      })}
    </div>
    <div className="buyer-tools">
      <span>{t("Chỉ tính đơn đã thanh toán trong kỳ. Tổng chi tiêu gồm phí giao hàng khách trả.")}</span>
      <input type="search" value={query} aria-label={t("Tìm tên, email hoặc số điện thoại")}
        placeholder={t("Tìm tên, email hoặc số điện thoại")} onChange={e => { setQuery(e.target.value); setLimit(5); }} />
    </div>
    {matches.length ? <div className="dashboard-table-scroll">
      <table>
        <thead><tr>
          <th>#</th><th>{t("Khách hàng")}</th><th>{t("Liên hệ")}</th>
          {Object.entries(metrics).map(([key, label]) => <th key={key} aria-sort={sort === key ? "descending" : undefined}>
            {t(label)}{sort === key && " ↓"}
          </th>)}
          <th>{t("Mua gần nhất")}</th>
        </tr></thead>
        <tbody>{matches.slice(0, limit).map(buyer => <tr key={buyer.user_id ?? buyer.phone}>
          <td><strong>{buyer.rank}</strong></td>
          <td><b>{buyer.name || (buyer.user_id == null ? t("Khách vãng lai") : t("Khách hàng"))}</b>
            {buyer.user_id != null && <small> #{buyer.user_id}</small>}</td>
          <td>
            {buyer.phone && <a href={`tel:${buyer.phone}`}>{buyer.phone}</a>}
            {buyer.email && <a href={`mailto:${encodeURIComponent(buyer.email).replace("%40", "@")}`}>{buyer.email}</a>}
            {!buyer.phone && !buyer.email && "—"}
          </td>
          <td>{buyer.orders}</td><td><b>{money(buyer.spent)}</b></td><td>{buyer.units}</td>
          <td>{dateTime(buyer.last_purchase)}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="dashboard-empty">{t(search ? "Không tìm thấy khách hàng phù hợp." : "Chưa có đơn đã thanh toán trong khoảng này.")}</p>}
    {matches.length > 5 && <button className="order-toggle mt-4" onClick={() => setLimit(limit < matches.length ? limit + 10 : 5)}>
      {t(limit < matches.length ? "Xem thêm" : "Thu gọn")} · {Math.min(limit, matches.length)}/{matches.length}
    </button>}
  </section>;
}
