import { beforeEach, describe, expect, it } from "vitest";
import { ROLES } from "../src/lib/permissions/constants.js";
import { resetDummyStore } from "../src/lib/store/dummy-store.js";
import {
  addOrUpdateCartItem,
  checkoutUserCart,
  createProductCategoryByAdmin,
  deleteProductCategoryByAdmin,
  getCartForUser,
  listShopCatalog,
  submitManualPaymentConfirmation,
  updateOrderStatusByAdmin,
  updateProductByAdmin,
  verifyOrderPaymentByAdmin,
} from "../src/repositories/shop-repository.js";
import {
  calculateCartSummary,
  validateOrderStatusTransition,
} from "../src/features/shop/cart-calculator.js";

const adminActor = {
  userId: "user-admin-1",
  role: ROLES.SUPER_ADMIN,
  status: "active",
  isAuthenticated: true,
};

const raniaActor = {
  userId: "user-member-1",
  role: ROLES.MEMBER,
  status: "active",
  isAuthenticated: true,
};

const alyaActor = {
  userId: "user-member-2",
  role: ROLES.MEMBER,
  status: "active",
  isAuthenticated: true,
};

describe("Shop Cart & Payment Integrity", () => {
  beforeEach(() => {
    resetDummyStore();
  });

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

  it("supports full cart -> checkout -> proof -> admin verification -> cancellation stock restore", async () => {
    const catalog = await listShopCatalog(raniaActor);
    expect(catalog.products.length).toBeGreaterThan(0);

    const added = await addOrUpdateCartItem(raniaActor, {
      productId: "prod-1",
      quantity: 1,
      mode: "increment",
    });
    expect(added.totalQuantity).toBe(1);

    const updatedCart = await addOrUpdateCartItem(raniaActor, {
      productId: "prod-1",
      quantity: 2,
      mode: "set",
    });
    expect(updatedCart.totalQuantity).toBe(2);

    const order = await checkoutUserCart(raniaActor, {
      customerName: "Rania Putri",
      customerPhone: "081210003001",
      customerEmail: "rania@pesantrendmanah.id",
      shippingAddress: "Ambil di Klub Pasuruan",
      paymentMethod: "bank_transfer_manual",
    });
    expect(order.orderStatus).toBe("pending_payment");
    expect((await getCartForUser(raniaActor)).items.length).toBe(0);

    await expect(
      submitManualPaymentConfirmation(alyaActor, order.id, {
        transferReference: "BCA a.n. Alya",
      })
    ).rejects.toThrow();

    const submitted = await submitManualPaymentConfirmation(raniaActor, order.id, {
      transferReference: "BCA a.n. Rania",
      notes: "Transfer pagi",
    });
    expect(submitted.paymentStatus).toBe("pending_verification");
    expect(submitted.orderStatus).toBe("awaiting_verification");

    await expect(
      submitManualPaymentConfirmation(raniaActor, order.id, {
        transferReference: "BCA ulang",
      })
    ).rejects.toThrow();

    const verified = await verifyOrderPaymentByAdmin(adminActor, order.id, {
      decision: "verified",
      notes: "Dana masuk",
    });
    expect(verified.paymentStatus).toBe("verified");
    expect(verified.orderStatus).toBe("paid");

    const updatedProduct = await updateProductByAdmin(adminActor, "prod-1", {
      categoryId: "cat-aksesori",
      imageUrl: "/images/figma/product-quiver-field-pro.png",
      isFeatured: false,
    });
    expect(updatedProduct.categoryLabel).toBe("AKSESORI");
    expect(updatedProduct.imageUrl).toBe("/images/figma/product-quiver-field-pro.png");

    const stockBeforeCancel = updatedProduct.stockQuantity;
    const cancelled = await updateOrderStatusByAdmin(adminActor, order.id, "cancelled");
    expect(cancelled.orderStatus).toBe("cancelled");

    const afterCancel = (await listShopCatalog(adminActor, { includeInactive: true })).products.find(
      (p) => p.id === "prod-1"
    );
    expect(afterCancel.stockQuantity).toBe(stockBeforeCancel + 2);

    const newCat = await createProductCategoryByAdmin(adminActor, {
      name: "Merchandise Pasuruan",
      description: "Kaos & topi klub",
    });
    expect(newCat.name).toBe("Merchandise Pasuruan");
    await deleteProductCategoryByAdmin(adminActor, newCat.id);
    const catalogAfterDel = await listShopCatalog(adminActor, { includeInactive: true });
    expect(catalogAfterDel.categories.some((c) => c.id === newCat.id)).toBe(false);
  });
});
