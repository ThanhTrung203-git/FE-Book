export const bookFormat = item => item.book_format ?? "paper";
export const cartKey = item => `${item.book_id ?? item.id}:${bookFormat(item)}`;
export const bookFormatLabel = format => ({
  paper: "Sách giấy",
  ebook: "Ebook",
  combo: "Combo sách giấy + Ebook",
})[format];

export const toOrderItem = item => ({
  book_id: item.id,
  book_format: bookFormat(item),
  quantity: item.quantity,
});
