import { describe, expect, it } from "vitest";
import {
  calculateCartSummary,
  validateOrderStatusTransition,
} from "../src/features/shop/cart-calculator.js";

describe("Shop Cart & Payment Integrity", () => {
  it("computes cart subtotal in IDR and detects stock shortages", () => {
    const summary = calculateCartSummary([
      {
        productId: "p1",
        variantId: "v1",
        quantity: 2,
        productName: "Jersey PTM 2026",
        variantName: "Ukuran L",
        unitPriceIdr: 245000,
        availableStock: 10,
        isActive: true,
      },
      {
        productId: "p2",
        variantId: null,
        quantity: 3,
        productName: "Quiver 3-Tube",
        variantName: null,
        unitPriceIdr: 325000,
        availableStock: 2,
        isActive: true,
      },
    ]);

    expect(summary.totalQuantity).toBe(5);
    expect(summary.subtotalIdr).toBe(2 * 245000 + 3 * 325000);
    expect(summary.hasStockIssues).toBe(true);
    expect(summary.stockErrors[0]).toContain("tersisa 2");
  });

  it("prevents marking an order as paid/processing/completed before payment verification", () => {
    expect(() =>
      validateOrderStatusTransition({
        paymentStatus: "unpaid",
        nextOrderStatus: "paid",
      })
    ).toThrow();

    expect(() =>
      validateOrderStatusTransition({
        paymentStatus: "pending_verification",
        nextOrderStatus: "shipped",
      })
    ).toThrow();

    expect(
      validateOrderStatusTransition({
        paymentStatus: "verified",
        nextOrderStatus: "paid",
      })
    ).toBe(true);

    expect(
      validateOrderStatusTransition({
        paymentStatus: "unpaid",
        nextOrderStatus: "cancelled",
      })
    ).toBe(true);
  });
});
