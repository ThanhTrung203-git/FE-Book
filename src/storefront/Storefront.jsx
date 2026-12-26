import EbookReader from "../ebooks/EbookReader.jsx";
import PriceRangeFilter, { priceRangeLabel } from "./PriceRangeFilter.jsx";
import StoreSearch from "./StoreSearch.jsx";
import StorefrontQuickLinks from "./StorefrontQuickLinks.jsx";
import { BookEngagement, CustomerActivityNav } from "../customer/CustomerFeatures.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Coffee,
  Grid2X2,
  Heart,
  Leaf,
  LoaderCircle,
  LogOut,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { CartPanel, CheckoutModal } from "../orders/OrderCheckout.jsx";
import { GuestChoice, GuestReceipt } from "../orders/GuestCheckout.jsx";
import { useLanguage } from "../shared/i18n.jsx";
import { HeaderDisplayControls } from "../theme/ThemePreferences.jsx";
import { bookFormat, bookFormatLabel, cartKey } from "../shared/bookFormats.js";
import { api } from "../shared/api.js";
import "./storefront.css";
import "../styles/promotions.css";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/$/, "");


async function getJson(path, signal) {
  const response = await fetch(API + path, { signal });
  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(result.message || "Không thể tải dữ liệu cửa hàng.");
  return result;
}

function BookCover({ book, large = false, eager = false }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [book.cover_url]);
  const className = large ? "store-cover store-cover-large" : "store-cover";
  return book.cover_url && !failed ? (
    <img
      className={className}
      src={book.cover_url}
      alt={t("Bìa sách {title}", { title: book.title })}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  ) : (
    <div className={`${className} store-cover-empty`}>
      <BookOpen />
      <span>{book.title || "Mộc Bookstore"}</span>
    </div>
  );
}

function PromotionalPrice({ book, compact = false }) {
  const { t, money } = useLanguage();
  const [now, setNow] = useState(Date.now());
  const original = Number(book.original_unit_price ?? book.price);
  const sale = Number(book.unit_price ?? book.sale_price ?? book.price);
  const promotion = book.product_promotion;
  useEffect(() => {
    if (!promotion?.end_at) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [promotion?.end_at]);
  const remaining = promotion?.end_at ? Date.parse(promotion.end_at) - now : 0;
  const remainingLabel = remaining > 0
    ? remaining >= 86400000
      ? t('Còn {days} ngày', { days: Math.ceil(remaining / 86400000) })
      : t('Còn {hours} giờ', { hours: Math.max(1, Math.ceil(remaining / 3600000)) })
    : '';
  if (!promotion || sale >= original || (promotion.end_at && remaining <= 0)) return <strong className={compact ? 'store-price compact' : 'store-price'}>{money(original)}</strong>;
  return <div className={`sale-price ${compact ? 'compact' : ''}`}>
    <span className="sale-price-line"><del>{money(original)}</del><b>{money(sale)}</b>{promotion.percent_off > 0 && <em>-{promotion.percent_off}%</em>}</span>
    <small>{promotion.name}{remainingLabel ? ` · ${remainingLabel}` : ''}</small>
  </div>;
}

function BookDetails({ book, onClose, loading, error, onAddToCart, token, user, onLogin, onOpenEbook }) {
  const { t, money, categoryLabel } = useLanguage();
  const closeButton = useRef(null);
  const [couponSuggestions, setCouponSuggestions] = useState([]);
  const [edition, setEdition] = useState(null);
  const [preview, setPreview] = useState(false);
  const versionPicker = useRef(null);
  const [ownsEbook, setOwnsEbook] = useState(false);
  const [format, setFormat] = useState("paper");
  useEffect(() => {
    const controller = new AbortController();
    getJson(`/ebooks/${book.id}`, controller.signal)
      .then(result => { if (!controller.signal.aborted) setEdition(result.data); })
      .catch(() => {});
    return () => controller.abort();
  }, [book.id]);
  const offered = Number(edition?.book_id) === Number(book.id) ? edition : null;
  useEffect(() => {
    if (!offered || !token || user?.role !== "customer") return;
    const controller = new AbortController();
    api(`/my/ebooks/${book.id}`, { token, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOwnsEbook(Boolean(data?.access?.some(item => item.first_page === null && item.last_page === null)));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [book.id, offered, token, user?.role]);
  const formats = ["paper"];
  if (offered && offered.ebook_available !== false) formats.push("ebook");
  if (offered?.combo_price != null) formats.push("combo");
  const selectedFormat = formats.includes(format) && !(ownsEbook && format === "combo") ? format : "paper";
  const variantPrice = selectedFormat === "ebook" ? offered?.full_price : offered?.combo_price;
  const separatePrice = Number(book.unit_price ?? book.price) + Number(offered?.full_price ?? 0);
  const savings = offered?.combo_price == null ? 0 : Math.max(0, separatePrice - Number(offered.combo_price));
  useEffect(() => {
    let active = true;
    getJson(`/promotions/books/${book.id}`).then((result) => {
      if (active) setCouponSuggestions(result.data || []);
    }).catch(() => { if (active) setCouponSuggestions([]); });
    return () => { active = false; };
  }, [book.id]);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const keydown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const buttons = [
          ...closeButton.current
            .closest("section")
            .querySelectorAll("button:not(:disabled)"),
        ];
        if (event.shiftKey && document.activeElement === buttons[0]) {
          event.preventDefault();
          buttons.at(-1)?.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === buttons.at(-1)
        ) {
          event.preventDefault();
          buttons[0]?.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keydown);
      if (previous?.isConnected) previous.focus();
    };
  }, [onClose]);
  return (
    <div
      className="store-modal-shade"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="store-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="store-detail-title"
      >
        <button
          ref={closeButton}
          className="store-detail-close"
          onClick={onClose}
          aria-label={t("Đóng")}
        >
          <X />
        </button>
        <div className="store-detail-main">
          <div>
            <div className="mp-detail-cover">
              <BookCover book={book} large />
            </div>
            {offered?.preview_pages > 0 && !ownsEbook &&
              <button type="button" className="reader-trigger" onClick={() => setPreview(true)}>
                <BookOpen size={17} /> {t("Đọc thử")} · {t("{count} trang", { count: offered.preview_pages })}
              </button>}
            {preview && offered && <EbookReader mode="preview" book={{ ...offered, cover_url: book.cover_url }}
              onClose={() => setPreview(false)} onChoose={() => {
                setPreview(false);
                setFormat(offered.ebook_available ? "ebook" : "combo");
                requestAnimationFrame(() => {
                  versionPicker.current?.querySelector("input:checked")?.focus();
                  versionPicker.current?.scrollIntoView({ block: "center" });
                });
              }} />}
          </div>
          <div className="store-detail-copy">
            <span className="store-category">
              {categoryLabel(book.category_name) || t("Sách")}
            </span>
            <h2 id="store-detail-title">{book.title}</h2>
            <p className="store-publisher">
              {book.authors || t("Chưa cập nhật tác giả")}
            </p>
            {loading && (
              <p className="store-detail-loading">
                <LoaderCircle className="spin" />
                {t("Đang tải thông tin sách…")}
              </p>
            )}
            {error && <p className="store-detail-error">{t(error)}</p>}
            {offered && <fieldset ref={versionPicker} className="mb-3 flex flex-wrap gap-2 rounded-lg border border-solid border-(--theme-border) px-3 py-2">
              <legend>{t("Phiên bản")}</legend>
              {formats.map(option =>
                <label key={option} className="inline-flex cursor-pointer items-center gap-1.5">
                  <input type="radio" name="book-format" checked={selectedFormat === option}
                    disabled={option === "combo" && ownsEbook} onChange={() => setFormat(option)} />
                  {t(bookFormatLabel(option))}
                </label>,
              )}
            </fieldset>}
            {ownsEbook && offered?.combo_price != null && <p role="status">
              {t("Bạn đã sở hữu Ebook của cuốn này. Hãy chọn sách giấy thay cho Combo.")}
            </p>}
            {offered?.is_demo && selectedFormat !== "paper" && <p className="my-2 text-(--theme-accent)">
              {t("Ebook demo · Nội dung giả lập")}
            </p>}
            {selectedFormat === "paper" ? <PromotionalPrice book={book} /> :
              <strong className="text-lg text-(--theme-accent)">{money(variantPrice)}</strong>}
            {selectedFormat === "combo" && savings > 0 && <p className="my-2 text-(--theme-accent)">
              {t("Tiết kiệm {amount} ({percent}%) so với mua riêng", {
                amount: money(savings), percent: Math.round(savings / separatePrice * 1000) / 10,
              })}
            </p>}
            {selectedFormat === "paper" && couponSuggestions.length > 0 && <section className="book-promo-suggestions" aria-label={t('Ưu đãi liên quan')}>
              <b>{t('Ưu đãi liên quan')}</b>
              {couponSuggestions.map((coupon) => <div key={coupon.id}><span><strong>{coupon.code}</strong> · {coupon.name}<small>{t('Đơn tối thiểu')} {money(coupon.min_order_amount)} · {t('Hạn dùng')}: {coupon.end_at}</small></span><small>{coupon.discount_type === 'percent' ? `${coupon.discount_value}%` : money(coupon.discount_value)} · {t('Có thể áp dụng')}</small></div>)}
              <small>{t('Điều kiện sẽ được xác nhận theo giỏ hàng khi thanh toán.')}</small>
            </section>}
            <p className="mp-detail-availability">
              {selectedFormat === "ebook" ? t("Đọc trực tuyến") : Number(book.stock_quantity) > 0 ? (
                <>
                  <CheckCircle2 size={15} />
                  {t("Còn hàng")}
                </>
              ) : (
                t("Tạm hết hàng")
              )}
            </p>
            <button
              className="primary store-add-cart"
              disabled={
                loading || Boolean(error) || (selectedFormat === "ebook" && ownsEbook)
                || (selectedFormat !== "ebook" && Number(book.stock_quantity) < 1)
              }
              onClick={() => onAddToCart(selectedFormat === "paper" ? book : {
                ...book, book_format: selectedFormat, price: variantPrice,
                unit_price: variantPrice, original_unit_price: variantPrice,
              })}
            >
              <ShoppingBag size={17} />
              {t("Thêm vào giỏ hàng")}
            </button>
            {offered && selectedFormat === "ebook" && <button type="button" className="secondary mt-2"
              onClick={onOpenEbook ? () => onOpenEbook(book.id) : onLogin}>{t("Xem bản điện tử")}</button>}
            <dl className="store-book-meta">
              <div>
                <dt>{t("Tác giả")}</dt>
                <dd>{book.authors || "—"}</dd>
              </div>
              <div>
                <dt>{t("Thể loại")}</dt>
                <dd>{categoryLabel(book.category_name) || "—"}</dd>
              </div>
              <div>
                <dt>{t("Nhà xuất bản")}</dt>
                <dd>{book.publisher || "—"}</dd>
              </div>
              <div>
                <dt>{t("Năm xuất bản")}</dt>
                <dd>{book.publication_year || "—"}</dd>
              </div>
              <div>
                <dt>{t("Khối lượng")}</dt>
                <dd>{book.weight_grams ? `${book.weight_grams} g` : "—"}</dd>
              </div>
              <div>
                <dt>{t("Số lượng")}</dt>
                <dd>{book.stock_quantity ?? 0}</dd>
              </div>
            </dl>
          </div>
        </div>
        <BookEngagement key={book.id} bookId={book.id} token={token} user={user} onLogin={onLogin} />
        <div className="mp-description">
          <h3>{t("Về cuốn sách")}</h3>
          <p>{book.description || t("Sách chưa có phần giới thiệu.")}</p>
        </div>
      </section>
    </div>
  );
}

function ProductCard({ book, onDetails, onAdd, added }) {
  const { t, money, categoryLabel } = useLanguage();
  const available = Number(book.stock_quantity) > 0;
  return (
    <article className="mp-product">
      <button
        className="mp-product-open"
        onClick={() => onDetails(book)}
        aria-label={t("Xem sách {title}", { title: book.title })}
      >
        <div className="mp-product-image">
          <BookCover book={book} />
          <span className="mp-view-detail">
            {t("Xem chi tiết")}
            <ArrowRight size={13} />
          </span>
        </div>
        <div className="mp-product-copy">
          <small>{categoryLabel(book.category_name) || t("Sách")}</small>
          <h3 title={book.title}>{book.title}</h3>
          <p className="mp-product-author" title={book.authors || ""}>
            {book.authors || t("Chưa cập nhật tác giả")}
          </p>
          <p className="mp-product-publisher">
            {book.publisher || t("Chưa cập nhật nhà xuất bản")}
          </p>
        </div>
      </button>
      <div className="mp-product-buy">
        <PromotionalPrice book={book} compact />
        <small className={available ? "available" : "unavailable"}>
          <span />
          {available ? t("Còn hàng") : t("Tạm hết")}
        </small>
        <button
          className={`mp-add-button ${added ? "is-added" : ""}`}
          disabled={!available}
          onClick={() => onAdd(book)}
          aria-label={t("Thêm {title} vào giỏ", { title: book.title })}
        >
          {added ? <Check size={16} /> : <ShoppingBag size={16} />}
          {added ? t("Đã thêm vào giỏ") : t("Thêm vào giỏ")}
        </button>
      </div>
    </article>
  );
}

export default function Storefront({
  onLogin,
  onRegister,
  accountLabel = "Đăng nhập",
  token = "",
  user = null,
  onViewOrders,
  onViewProfile,
  onLogout,
  onOrderCreated,
  onWishlist,
  onOpenOrder,
  focusBookId,
  onOpenEbook,
  onViewEbooks,
}) {
  const { t, money, categoryLabel } = useLanguage();
  const [books, setBooks] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState(false);
  const [meta, setMeta] = useState({ page: 1, limit: 12, total: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [searchHelp, setSearchHelp] = useState(null);
  const [category, setCategory] = useState("");
  const [priceRange, setPriceRange] = useState("");
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [allCategories, setAllCategories] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadCount, setReloadCount] = useState(0);
  const [error, setError] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const accountMenuCloseTimer = useRef(null);
  const detailRequest = useRef(null);
  const openAccountMenu = () => {
    clearTimeout(accountMenuCloseTimer.current);
    setAccountMenuOpen(true);
  };
  const scheduleAccountMenuClose = () => {
    clearTimeout(accountMenuCloseTimer.current);
    accountMenuCloseTimer.current = setTimeout(() => {
      setAccountMenuOpen(false);
      accountMenuCloseTimer.current = null;
    }, 100);
  };
  const closeAccountMenu = () => {
    clearTimeout(accountMenuCloseTimer.current);
    accountMenuCloseTimer.current = null;
    setAccountMenuOpen(false);
  };
  const cartStorageKey = user?.id ? `book-cart-${user.id}` : "book-cart-guest";
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(cartStorageKey) || "[]");
      return Array.isArray(saved)
        ? saved.filter(
            (item) =>
              item?.id && Number.isInteger(item.quantity) && item.quantity > 0,
          )
        : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [guestChoice, setGuestChoice] = useState(false);
  const [receipt, setReceipt] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (token || params.get("payment") !== "vnpay") return null;
    const returnId = Number(params.get("order_id"));
    const code = sessionStorage.getItem("guest-payment-" + returnId);
    return code ? { returnId, code } : null;
  });
  const [cartNotice, setCartNotice] = useState(null);
  const [addedId, setAddedId] = useState(null);
  const addedTimer = useRef(null);
  const catalog = useRef(null);
  const filterPanel = useRef(null);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const pageCount = Math.max(1, Math.ceil(meta.total / (meta.limit || 12)));
  const selectedCategory = categories.find(
    (item) => String(item.id) === category,
  );
  const activeFilterCount =
    Number(Boolean(category)) + Number(Boolean(priceRange)) + Number(inStock);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const closeOutside = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) {
        closeAccountMenu();
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") closeAccountMenu();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
  }, [cartStorageKey, cart]);
  useEffect(
    () => () => {
      clearTimeout(addedTimer.current);
      clearTimeout(accountMenuCloseTimer.current);
      detailRequest.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    filterPanel.current?.querySelector("button")?.focus();
    const closeOnDesktop = () => {
      if (window.innerWidth > 650) setFiltersOpen(false);
    };
    const keydown = (event) => {
      if (event.key === "Escape") setFiltersOpen(false);
      if (event.key === "Tab") {
        const controls = [
          ...filterPanel.current.querySelectorAll("button, input"),
        ];
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("resize", closeOnDesktop);
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("resize", closeOnDesktop);
      document.removeEventListener("keydown", keydown);
      if (previous?.isConnected) previous.focus();
    };
  }, [filtersOpen]);
  useEffect(() => {
    const controller = new AbortController();
    setCategoryError(false);
    getJson("/categories", controller.signal)
      .then((result) => setCategories(result.data || []))
      .catch((error) => {
        if (error.name !== "AbortError") setCategoryError(true);
      });
    getJson("/books?page=1&limit=6", controller.signal)
      .then((result) => {
        const items = result.data || [];
        setFeatured(
          [
            ...items.filter((book) => book.cover_url),
            ...items.filter((book) => !book.cover_url),
          ].slice(0, 3),
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [reloadCount]);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      limit: "12",
      sort,
    });
    if (search) params.set("search", search);
    if (category) params.set("category_id", category);
    if (priceRange) {
      const [min, max] = priceRange.split(":");
      if (min) params.set("min_price", min);
      if (max) params.set("max_price", max);
    }
    if (inStock) params.set("in_stock", "1");
    setLoading(true);
    setError("");
    const requestTimer = window.setTimeout(() => {
      getJson(`/books?${params}`, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setSearchHelp(result.search_help || null);
          setBooks(result.data || []);
          setMeta(result.meta || { page, limit: 12, total: 0 });
        })
        .catch((error) => {
          if (error.name !== "AbortError") setError(error.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => { window.clearTimeout(requestTimer); controller.abort(); };
  }, [page, search, category, priceRange, inStock, sort, reloadCount]);

  function scrollToCatalog() {
    catalog.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function chooseCategory(value) {
    setCategory(String(value));
    setPage(1);
    setFiltersOpen(false);
    scrollToCatalog();
  }
  function resetFilters() {
    setCategory("");
    setPriceRange("");
    setInStock(false);
    setSearch("");
    setSearchInput("");
    setSort("newest");
    setPage(1);
  }
  function submitSearch(term) {
    setSearchInput(term);
    setSearch(term);
    setPage(1);
    scrollToCatalog();
  }
  function clearSearchFilters() {
    setCategory(''); setPriceRange(''); setInStock(false); setPage(1);
  }
  function chooseSuggestedCategory(value) {
    setSearchInput("");
    setSearch("");
    setPriceRange("");
    setInStock(false);
    chooseCategory(value);
  }
  const closeDetails = useCallback(() => {
    detailRequest.current?.abort();
    setSelectedBook(null);
    setDetailError("");
  }, []);
  async function showDetails(book) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setSelectedBook(book);
    setDetailLoading(true);
    setDetailError("");
    try {
      const result = await getJson(`/books/${book.id}`, controller.signal);
      setSelectedBook(result.data || book);
    } catch (error) {
      if (error.name !== "AbortError") setDetailError(error.message);
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }
  useEffect(() => { if(focusBookId)showDetails({id:focusBookId}); }, [focusBookId]);
  function addToCart(book) {
    const format = bookFormat(book);
    if (format !== "ebook" && Number(book.stock_quantity) < 1) return;
    const existing = cart.find(item => cartKey(item) === cartKey(book));
    const physicalCount = cart.filter(item => item.id === book.id && bookFormat(item) !== "ebook")
      .reduce((sum, item) => sum + item.quantity, 0);
    const otherDigitalFormat = cart.some(item => item.id === book.id && bookFormat(item) !== "paper" && cartKey(item) !== cartKey(book));
    if (format !== "paper" && otherDigitalFormat) {
      setCartNotice({ key: "Hãy chọn Ebook hoặc Combo cho cùng một đầu sách.", type: "warning" });
      return;
    }
    if (format === "ebook" && existing) {
      setCartNotice({ key: "Ebook đã có trong giỏ hàng.", type: "warning" });
      return;
    }
    if (format !== "ebook" && physicalCount >= Number(book.stock_quantity)) {
      setCartNotice({
        key: "Giỏ hàng đã có đủ số lượng sách hiện có.",
        type: "warning",
      });
      return;
    }
    setCart((current) => {
      const existing = current.find(item => cartKey(item) === cartKey(book));
      return existing
        ? current.map((item) =>
            cartKey(item) === cartKey(book)
              ? {
                  ...book,
                  quantity: Math.min(
                    item.quantity + 1,
                    Number(book.stock_quantity),
                  ),
                }
              : item,
          )
        : [...current, { ...book, quantity: 1 }];
    });
    closeDetails();
    setAddedId(book.id);
    setCartNotice({ key: "Đã thêm sách vào giỏ hàng.", type: "success" });
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAddedId(null), 2200);
  }
  function changePage(next) {
    setPage(next);
    scrollToCatalog();
  }

  return (
    <main className="storefront marketplace" id="top">
      <a className="mp-skip" href="#books">
        {t("Đến danh sách sách")}
      </a>
      <div className="mp-top-strip">
        <div>
          <span>
            <Leaf size={13} />
            {t("Đọc chậm. Sống sâu.")}
          </span>
          <span>
            <Truck size={14} />
            {t("Giao hàng tận nơi")}
          </span>
        </div>
      </div>
      <header className="store-header mp-header">
        <div className="mp-header-main">
          <a
            className="brand store-brand"
            href="#top"
            aria-label="Mộc Bookstore"
          >
            <i>
              <BookOpen />
            </i>
            mộc<span>.</span>
          </a>
          <StoreSearch key={user?.id || 'guest'} storageKey={'book-search-history-' + (user?.id || 'guest')}
            value={searchInput} submittedSearch={search} onChange={setSearchInput} onSearch={submitSearch}
            onClear={() => { setSearchInput(''); setSearch(''); setPage(1); }}
            featured={featured} onBook={showDetails} onCategory={chooseSuggestedCategory} />
          <div className="store-header-actions mp-header-actions">
            {token && user?.role === "customer" && <CustomerActivityNav token={token} onOpenOrder={onOpenOrder} onWishlist={onWishlist} />}
            {token && user?.role === "customer" ? (
              <div
                className={`mp-account-menu ${accountMenuOpen ? "is-open" : ""}`}
                ref={accountMenuRef}
                onMouseEnter={openAccountMenu}
                onMouseLeave={scheduleAccountMenuClose}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    closeAccountMenu();
                  }
                }}
              >
                <button
                  className="mp-header-action mp-account"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  onClick={() => {
                    clearTimeout(accountMenuCloseTimer.current);
                    setAccountMenuOpen((open) => !open);
                  }}
                >
                  <UserRound size={22} />
                  <span>{t(accountLabel)}</span>
                </button>
                {accountMenuOpen && (
                  <div className="mp-account-dropdown" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeAccountMenu();
                        onViewProfile?.();
                      }}
                    >
                      <UserRound size={16} /> {t("Hồ sơ")}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { closeAccountMenu(); onViewEbooks?.(); }}>
                      <BookOpen size={16} /> {t("Tủ sách điện tử")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeAccountMenu();
                        onLogout?.();
                      }}
                    >
                      <LogOut size={16} /> {t("Đăng xuất")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                className="mp-header-action mp-account"
                type="button"
                onClick={onLogin}
              >
                <UserRound size={22} />
                <span>{t(accountLabel)}</span>
              </button>
            )}
            {token && user?.role === "customer" && (
              <button
                className="mp-header-action mp-orders"
                type="button"
                onClick={onViewOrders}
              >
                <PackageCheck size={22} />
                <span>{t("Đơn hàng của tôi")}</span>
              </button>
            )}
            <button
              className="mp-header-action mp-cart"
              onClick={() => setCartOpen(true)}
              aria-label={t("Giỏ hàng ({count})", { count: cartCount })}
            >
              <span className="mp-cart-icon">
                <ShoppingBag size={23} />
                {cartCount > 0 && <b>{cartCount}</b>}
              </span>
              <span>{t("Giỏ hàng")}</span>
            </button>
            <HeaderDisplayControls />
          </div>
        </div>
      </header>

      <div className="mp-container">
        <section className="mp-discover" aria-labelledby="mp-discover-title">
          <div className="mp-hero-banner">
            <div className="mp-hero-copy">
              <span className="mp-eyebrow">
                <span />
                {t("TRẠM DỪNG CỦA NGƯỜI YÊU SÁCH")}
              </span>
              <h1 id="mp-discover-title">
                {t("Lật một trang sách,")}
                <br />
                <em>{t("mở một thế giới.")}</em>
              </h1>
              <p>
                {t(
                  "Từ những câu chuyện nhỏ đến những ý tưởng lớn. Tìm cuốn sách dành riêng cho bạn tại Mộc.",
                )}
              </p>
              <a className="mp-hero-cta" href="#books">
                {t("Khám phá ngay")}
                <ArrowRight size={17} />
              </a>
              <div className="mp-hero-note">
                <span />
                <span />
                <span />
                {t("Mỗi ngày, một chút cảm hứng mới")}
              </div>
            </div>
            <div className="mp-hero-visual" aria-hidden="true">
              <span className="mp-hero-orbit" />
              <Sparkles className="mp-hero-sparkle" />
              <span className="mp-hero-star">✦</span>
              <div className="mp-hero-books">
                {featured.length ? (
                  featured.slice(0, 3).map((book, index) => (
                    <div className={`mp-hero-book book-${index}`} key={book.id}>
                      <BookCover book={book} eager />
                    </div>
                  ))
                ) : (
                  <div className="mp-illustrated-book">
                    <BookOpen />
                    <span>MỘC</span>
                    <small>{t("ĐỌC CHẬM. SỐNG SÂU.")}</small>
                  </div>
                )}
              </div>
              <span className="mp-hero-seal">
                {t("Một cuốn sách hay")}
                <Heart size={17} />
                {t("Một ngày thật khác")}
              </span>
            </div>
          </div>
          <div className="mp-feature-panels">
            <button
              className="mp-editorial-card"
              onClick={() => {
                resetFilters();
                scrollToCatalog();
              }}
            >
              <span>
                <Sparkles size={15} />
                {t("VỪA LÊN KỆ")}
              </span>
              <h2>
                {t("Cuốn sách tiếp theo")}
                <br />
                {t("đang chờ bạn.")}
              </h2>
              <span className="mp-editorial-link">
                {t("Xem sách mới")}
                <ArrowRight size={16} />
              </span>
              <BookOpen className="mp-panel-icon" />
            </button>
            <a className="mp-reading-card" href="#about">
              <Coffee size={25} />
              <span>
                <b>{t("Chậm lại một chút.")}</b>
                <small>{t("Dành thời gian cho điều bạn yêu.")}</small>
              </span>
              <ChevronRight size={18} />
            </a>
          </div>
        </section>

        <section
          className="mp-catalog"
          id="books"
          ref={catalog}
          aria-labelledby="mp-catalog-title"
        >
          <div className="mp-catalog-heading">
            <div>
              <span className="mp-eyebrow">{t("TỦ SÁCH NHÀ MỘC")}</span>
              <h2 id="mp-catalog-title">
                {search
                  ? t("Kết quả tìm kiếm")
                  : selectedCategory
                    ? categoryLabel(selectedCategory.name)
                    : t("Tìm một cuốn sách, thêm một niềm vui")}
              </h2>
              <p aria-live="polite">
                {loading
                  ? t("Đang tải sách…")
                  : t("{count} cuốn sách dành cho bạn", {
                      count: error ? 0 : meta.total,
                    })}
                {search && <> · “{search}”</>}
              </p>
            </div>
            <span className="mp-heading-decoration">
              <Sprout size={36} strokeWidth={1.2} />
            </span>
          </div>
          {cartNotice && (
            <div className={`mp-cart-notice ${cartNotice.type}`} role="status">
              <CheckCircle2 size={18} />
              <span>{t(cartNotice.key, cartNotice.params)}</span>
              <button onClick={() => setCartOpen(true)}>
                {t("Xem giỏ hàng")}
                <ArrowRight size={14} />
              </button>
              <button
                onClick={() => setCartNotice(null)}
                aria-label={t("Đóng")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          <div className="mp-catalog-layout">
            {filtersOpen && (
              <button
                className="mp-filter-backdrop"
                onClick={() => setFiltersOpen(false)}
                aria-label={t("Đóng bộ lọc")}
                tabIndex={-1}
              />
            )}
            <aside
              ref={filterPanel}
              className={`mp-filter-sidebar ${filtersOpen ? "is-open" : ""}`}
              id="mp-filters"
              role={filtersOpen ? "dialog" : undefined}
              aria-modal={filtersOpen || undefined}
              aria-label={t("Bộ lọc sách")}
            >
              <div className="mp-filter-title">
                <SlidersHorizontal size={17} />
                <h3>{t("Bộ lọc tìm kiếm")}</h3>
                {activeFilterCount > 0 && (
                  <button onClick={resetFilters}>{t("Xóa lọc")}</button>
                )}
                <button
                  className="mp-filter-close"
                  onClick={() => setFiltersOpen(false)}
                  aria-label={t("Đóng bộ lọc")}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="mp-filter-group">
                <h4>{t("Thể loại")}</h4>
                <div className="mp-category-list">
                  <button
                    className={!category ? "active" : ""}
                    onClick={() => chooseCategory("")}
                    aria-pressed={!category}
                  >
                    <Grid2X2 size={15} />
                    {t("Tất cả sách")}
                    {!category && <Check size={14} />}
                  </button>
                  {(allCategories ? categories : categories.slice(0, 8)).map(
                    (item) => (
                      <button
                        key={item.id}
                        className={category === String(item.id) ? "active" : ""}
                        aria-pressed={category === String(item.id)}
                        onClick={() => chooseCategory(item.id)}
                      >
                        {categoryLabel(item.name)}
                        {category === String(item.id) && <Check size={14} />}
                      </button>
                    ),
                  )}
                </div>
                {categories.length > 8 && (
                  <button
                    className="mp-more-categories"
                    onClick={() => setAllCategories(!allCategories)}
                  >
                    {allCategories ? t("Thu gọn") : t("Xem tất cả thể loại")}
                    <ChevronDown
                      size={14}
                      className={allCategories ? "rotated" : ""}
                    />
                  </button>
                )}
                {categoryError && (
                  <button
                    className="mp-more-categories"
                    onClick={() => setReloadCount((value) => value + 1)}
                  >
                    {t("Thử tải lại")}
                  </button>
                )}
              </div>
              <PriceRangeFilter value={priceRange} onChange={(value) => { setPriceRange(value); setPage(1); }} />
              <div className="mp-filter-group">
                <h4>{t("Tình trạng")}</h4>
                <label className="mp-radio">
                  <input
                    type="checkbox"
                    checked={inStock}
                    onChange={(event) => {
                      setInStock(event.target.checked);
                      setPage(1);
                    }}
                  />
                  <span>{t("Chỉ hiện sách còn hàng")}</span>
                </label>
              </div>
              <div className="mp-filter-note">
                <BookOpen size={26} strokeWidth={1.4} />
                <b>{t("Chọn bằng trái tim.")}</b>
                <p>{t("Cuốn sách phù hợp luôn đáng để chờ đợi.")}</p>
              </div>
              <button
                className="mp-apply-filters"
                onClick={() => setFiltersOpen(false)}
              >
                {t("Xem kết quả")}
                <ArrowRight size={15} />
              </button>
            </aside>
            <div className="mp-results">
              <div className="mp-catalog-toolbar">
                <button
                  className="mp-mobile-filter"
                  onClick={() => setFiltersOpen(!filtersOpen)}
                  aria-expanded={filtersOpen}
                  aria-controls="mp-filters"
                >
                  <SlidersHorizontal size={16} />
                  {t("Bộ lọc")}
                  {activeFilterCount > 0 && <b>{activeFilterCount}</b>}
                </button>
                <label className="mp-sort">
                  <span>{t("Sắp xếp:")}</span>
                  <select
                    value={sort}
                    onChange={(event) => {
                      setSort(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="newest">{t("Mới nhất")}</option>
                    <option value="price_asc">{t("Giá: Thấp đến cao")}</option>
                    <option value="price_desc">{t("Giá: Cao đến thấp")}</option>
                    <option value="title_asc">{t("Tên sách: A – Z")}</option>
                  </select>
                  <ChevronDown size={14} />
                </label>
              </div>
              {(activeFilterCount > 0 || search) && (
                <div className="mp-active-filters">
                  {search && (
                    <button
                      onClick={() => {
                        setSearch("");
                        setSearchInput("");
                        setPage(1);
                      }}
                    >
                      “{search}”<X size={13} />
                    </button>
                  )}
                  {selectedCategory && (
                    <button onClick={() => chooseCategory("")}>
                      {categoryLabel(selectedCategory.name)}
                      <X size={13} />
                    </button>
                  )}
                  {priceRange && (
                    <button
                      onClick={() => {
                        setPriceRange("");
                        setPage(1);
                      }}
                    >
                      {priceRangeLabel(priceRange, money, t)}
                      <X size={13} />
                    </button>
                  )}
                  {inStock && (
                    <button
                      onClick={() => {
                        setInStock(false);
                        setPage(1);
                      }}
                    >
                      {t("Còn hàng")}
                      <X size={13} />
                    </button>
                  )}
                  <button className="mp-clear-all" onClick={resetFilters}>
                    {t("Xóa tất cả")}
                  </button>
                </div>
              )}
              <div aria-busy={loading}>
                {loading ? (
                  <div
                    className="mp-product-grid mp-skeletons"
                    aria-label={t("Đang tải sách…")}
                  >
                    {Array.from({ length: 8 }, (_, index) => (
                      <div className="mp-skeleton" key={index}>
                        <div />
                        <span />
                        <span />
                        <span />
                      </div>
                    ))}
                  </div>
                ) : error ? (
                  <div className="mp-empty">
                    <BookOpen />
                    <h3>{t("Chưa thể tải tủ sách")}</h3>
                    <p>{t(error)}</p>
                    <button
                      className="primary"
                      onClick={() => setReloadCount((value) => value + 1)}
                    >
                      {t("Thử tải lại")}
                    </button>
                  </div>
                ) : books.length === 0 ? (
                  <div className="mp-empty">
                    <Search />
                    <h3>{t("Chưa tìm thấy cuốn sách phù hợp")}</h3>
                    <p>
                      {t(
                        "Thử đổi từ khóa hoặc bớt bộ lọc để khám phá thêm nhé.",
                      )}
                    </p>
                    {search && searchHelp?.unfiltered_total > 0 && <div className="mp-search-help" role="status">
                      <p>{t('Có {count} sách phù hợp ngoài bộ lọc hiện tại.', { count: searchHelp.unfiltered_total })}</p>
                      <button className="secondary" onClick={clearSearchFilters}>{t('Bỏ bộ lọc, giữ từ khóa')}</button>
                    </div>}
                    {search && searchHelp?.suggestions?.length > 0 && <div className="mp-search-help">
                      <b>{t('Có phải bạn muốn tìm?')}</b>
                      <div className="mp-search-suggestions">{searchHelp.suggestions.map((item) => <button key={item.title} className="secondary" onClick={() => submitSearch(item.title)}>{item.title}</button>)}</div>
                      {activeFilterCount > 0 && <small>{t('Các bộ lọc hiện tại vẫn được giữ nguyên.')}</small>}
                    </div>}
                    <button className="primary" onClick={resetFilters}>
                      {t("Xem tất cả sách")}
                    </button>
                  </div>
                ) : (
                  <div className="mp-product-grid">
                    {books.map((book) => (
                      <ProductCard
                        key={book.id}
                        book={book}
                        onDetails={showDetails}
                        onAdd={addToCart}
                        added={addedId === book.id}
                      />
                    ))}
                  </div>
                )}
              </div>
              {!loading && !error && meta.total > 0 && (
                <nav
                  className="mp-pagination"
                  aria-label={t("Phân trang sách")}
                >
                  <span>
                    {t("Hiển thị {from}–{to} trong {total} sách", {
                      from: (page - 1) * meta.limit + 1,
                      to: Math.min(page * meta.limit, meta.total),
                      total: meta.total,
                    })}
                  </span>
                  <div>
                    <button
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                      aria-label={t("Trang trước")}
                    >
                      <ArrowLeft size={16} />
                    </button>
                    {Array.from(
                      new Set(
                        [1, page - 1, page, page + 1, pageCount].filter(
                          (value) => value > 0 && value <= pageCount,
                        ),
                      ),
                    )
                      .sort((a, b) => a - b)
                      .map((value, index, values) => (
                        <span key={value}>
                          {index > 0 && value - values[index - 1] > 1 && (
                            <span className="mp-page-gap">…</span>
                          )}
                          <button
                            className={value === page ? "active" : ""}
                            aria-current={value === page ? "page" : undefined}
                            onClick={() => changePage(value)}
                          >
                            {value}
                          </button>
                        </span>
                      ))}
                    <button
                      disabled={page >= pageCount}
                      onClick={() => changePage(page + 1)}
                      aria-label={t("Trang sau")}
                    >
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </nav>
              )}
            </div>
          </div>
        </section>
        <section
          className="mp-service-strip"
          aria-label={t("Mua sắm cùng Mộc")}
        >
          <div>
            <BookOpen />
            <span>
              <b>{t("Một tủ sách, nhiều lựa chọn")}</b>
              <small>{t("Khám phá theo thể loại yêu thích")}</small>
            </span>
          </div>
          <div>
            <Truck />
            <span>
              <b>{t("Giao hàng tận nơi")}</b>
              <small>{t("Theo dõi đơn ngay trong tài khoản")}</small>
            </span>
          </div>
          <div>
            <ShieldCheck />
            <span>
              <b>{t("An tâm mua sắm")}</b>
              <small>{t("Thông tin tài khoản được bảo vệ")}</small>
            </span>
          </div>
        </section>
        <section className="mp-about" id="about">
          <div>
            <span className="mp-eyebrow">{t("MỘC · MỘT GÓC AN YÊN")}</span>
            <h2>
              {t("Sách hay ở lại.")}
              <br />
              <em>{t("Những điều đẹp cũng vậy.")}</em>
            </h2>
          </div>
          <div>
            <p>
              {t(
                "Một góc nhỏ cho người yêu sách. Mộc tin rằng mỗi cuốn sách đều có một người đang chờ để gặp. Có thể là bạn, trong một ngày rất đỗi bình thường.",
              )}
            </p>
            <a href="#books">
              {t("Tìm cuốn sách của bạn")}
              <ArrowRight size={16} />
            </a>
          </div>
          <Leaf className="mp-about-leaf" />
        </section>
      </div>
      <footer className="store-footer">
        <span>© 2026 Mộc Bookstore · {t("Đọc chậm. Sống sâu.")}</span>
      </footer>
      <StorefrontQuickLinks />
      {selectedBook && (
        <BookDetails
          key={selectedBook.id}
          book={selectedBook}
          loading={detailLoading}
          error={detailError}
          onClose={closeDetails}
          onAddToCart={addToCart}
          token={token} user={user} onLogin={onLogin} onOpenEbook={onOpenEbook}
        />
      )}
      {cartOpen && (
        <CartPanel
          cart={cart}
          setCart={setCart}
          token={token}
          onClose={() => setCartOpen(false)}
          onCheckout={() => {
            setCartOpen(false);
            if (token) setCheckoutOpen(true);
            else setGuestChoice(true);
          }}
        />
      )}
      {guestChoice && <GuestChoice digital={cart.some(item => bookFormat(item) !== "paper")}
        onRegister={onRegister} onLogin={onLogin}
        onClose={() => { setGuestChoice(false); setCartOpen(true); }}
        onContinue={() => { setGuestChoice(false); setCheckoutOpen(true); }} />}
      {receipt && <GuestReceipt receipt={receipt} onClose={() => {
        if (receipt.returnId) {
          sessionStorage.removeItem("guest-payment-" + receipt.returnId);
          const url = new URL(location.href);
          for (const key of ["payment", "order_id", "result"]) url.searchParams.delete(key);
          history.replaceState(null, "", url);
        }
        setReceipt(null);
      }} />}
      {checkoutOpen && (
        <CheckoutModal
          onRegister={onRegister}
          cart={cart}
          token={token}
          user={user}
          onClose={() => setCheckoutOpen(false)}
          onComplete={(order, emailSent, paymentError) => {
            setCart([]);
            try {
              localStorage.removeItem(cartStorageKey);
            } catch {
              // The in-memory cart is still cleared if browser storage is unavailable.
            }
            setCheckoutOpen(false);
            if (!token) {
              setCartNotice(null);
              if (order.guestVnpay && !paymentError) {
                sessionStorage.setItem("guest-payment-" + order.id, order.order_code);
              } else {
                setReceipt({ code: order.order_code, email: order.guestEmail, sent: emailSent,
                  status: paymentError ? "unpaid" : "cod" });
              }
              return;
            }
            setCartNotice(paymentError ? {
              key: "Đơn hàng {code} đã tạo nhưng chưa tạo được liên kết thanh toán VNPAY. Vào Đơn hàng của tôi để thử lại.",
              params: { code: order?.order_code || "" },
              type: "warning",
            } : {
              key: emailSent
                ? "Đặt hàng thành công: {code}. Thông tin đơn hàng đã gửi đến email của bạn."
                : "Đặt hàng thành công: {code}. Không gửi được email xác nhận; bạn có thể xem đơn hàng trong tài khoản.",
              params: { code: order?.order_code || "" },
              type: "success",
            });
            onOrderCreated?.(order);
          }}
        />
      )}
    </main>
  );
}
