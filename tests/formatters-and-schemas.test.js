import { afterEach, describe, expect, it } from "vitest";
import { formatDateID, formatIDR } from "../src/lib/utils/formatters.js";
import {
  getSupabasePublicConfig,
  getSupabaseServiceKey,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "../src/lib/supabase/config.js";
import { registerSchema } from "../src/schemas/auth.js";
import { trainingSessionSchema } from "../src/schemas/training.js";
import { checkoutSchema } from "../src/schemas/shop.js";

describe("Indonesian Localization Formatters", () => {
  it("formats currency into IDR without decimals", () => {
    const formatted = formatIDR(245000);
    expect(formatted).toContain("245.000");
    expect(formatted).toContain("Rp");
  });

  it("formats dates into DD/MM/YYYY in Asia/Jakarta", () => {
    expect(formatDateID("2026-12-16")).toBe("16/12/2026");
    // 2026-12-16T20:00:00Z is 2026-12-17 03:00 WIB in Asia/Jakarta
    expect(formatDateID("2026-12-16T20:00:00Z")).toBe("17/12/2026");
  });
});

describe("Zod Domain Validation Schemas", () => {
  it("rejects mismatched password confirmation on registration", () => {
    const res = registerSchema.safeParse({
      fullName: "Zaidan Al-Farizi",
      email: "zaidan@example.com",
      password: "Password123!",
      confirmPassword: "DifferentPassword",
    });
    expect(res.success).toBe(false);
  });

  it("validates training session time order", () => {
    const bad = trainingSessionSchema.safeParse({
      title: "Latihan Sore Barebow Standart",
      discipline: "Barebow Standart",
      sessionDate: "2026-12-20",
      startTime: "16:00",
      endTime: "15:00",
      location: "Lapangan PesanTrendManah Pasuruan",
    });
    expect(bad.success).toBe(false);

    const good = trainingSessionSchema.safeParse({
      title: "Latihan Sore Barebow Standart",
      discipline: "Barebow Standart",
      sessionDate: "2026-12-20",
      startTime: "15:00",
      endTime: "17:00",
      location: "Lapangan PesanTrendManah Pasuruan",
    });
    expect(good.success).toBe(true);
  });

  it("validates checkout payload", () => {
    const res = checkoutSchema.safeParse({
      customerName: "Ahmad Fauzi",
      customerPhone: "081234567890",
      customerEmail: "ahmad@example.com",
      shippingAddress: "Jl. Veteran No. 9a, Kota Pasuruan, Jawa Timur 67129",
      paymentMethod: "bank_transfer_manual",
    });
    expect(res.success).toBe(true);
  });
});

describe("Supabase Environment Key Compatibility", () => {
  const savedEnv = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    pub: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    sec: process.env.SUPABASE_SECRET_KEY,
    svc: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  afterEach(() => {
    const entries = [
      ["NEXT_PUBLIC_SUPABASE_URL", savedEnv.url],
      ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", savedEnv.pub],
      ["NEXT_PUBLIC_SUPABASE_ANON_KEY", savedEnv.anon],
      ["SUPABASE_SECRET_KEY", savedEnv.sec],
      ["SUPABASE_SERVICE_ROLE_KEY", savedEnv.svc],
    ];
    for (const [key, val] of entries) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  });

  it("accepts both NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and legacy NEXT_PUBLIC_SUPABASE_ANON_KEY", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_real_key_123";

    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabasePublicConfig().anonKey).toBe("sb_publishable_real_key_123");

    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJ_legacy_anon_key_123";
    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabasePublicConfig().anonKey).toBe("eyJ_legacy_anon_key_123");
  });

  it("accepts both SUPABASE_SECRET_KEY and legacy SUPABASE_SERVICE_ROLE_KEY", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_real_key_123";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SECRET_KEY = "sb_secret_real_key_456";

    expect(isSupabaseAdminConfigured()).toBe(true);
    expect(getSupabaseServiceKey()).toBe("sb_secret_real_key_456");

    process.env.SUPABASE_SECRET_KEY = "your-supabase-secret-key";
    expect(isSupabaseAdminConfigured()).toBe(false);
  });
});
