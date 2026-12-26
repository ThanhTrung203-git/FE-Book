import test from "node:test";
import assert from "node:assert/strict";
import { mergeCarts } from "../src/orders/guestCart.js";

test("login merges guest paper copies without duplicating digital rights", () => {
  const paper = { id: 1, quantity: 2 };
  const ebook = { id: 1, book_format: "ebook", quantity: 1 };
  const other = { id: 2, quantity: 1 };
  assert.deepEqual(mergeCarts([paper, ebook], [paper, ebook, other]), [
    { id: 1, quantity: 4 }, ebook, other,
  ]);
});
