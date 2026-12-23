import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ROLES } from "../src/lib/permissions/constants.js";
import { resetDummyStore } from "../src/lib/store/dummy-store.js";
import { handleApiError } from "../src/lib/utils/api-response.js";
import {
  formatMonthYearID,
  formatStatusLabelID,
} from "../src/lib/utils/formatters.js";
import { signActorEnvelope, verifyActorEnvelope } from "../src/lib/auth/actor-header.js";
import {
  checkRateLimit,
  RateLimitError,
  resetRateLimitStore,
} from "../src/lib/utils/rate-limit.js";
import {
  athleteSelfUpdateSchema,
  userManagementSchema,
} from "../src/schemas/member.js";
import {
  cartMutationSchema,
  paymentProofSchema,
  productUpdateSchema,
} from "../src/schemas/shop.js";
import { clubContentSchema, trainingUpdateSchema } from "../src/schemas/training.js";
import {
  listCoachesForActor,
  updateAthleteForActor,
} from "../src/repositories/users-repository.js";
import { upsertClubContent } from "../src/repositories/activities-repository.js";
import { updateProductByAdmin } from "../src/repositories/shop-repository.js";
import robots from "../src/app/robots.js";
import sitemap from "../src/app/sitemap.js";

const adminActor = {
  isAuthenticated: true,
  userId: "user-admin-1",
  role: ROLES.SUPER_ADMIN,
  status: "active",
  fullName: "Dimas Pratama",
};

const memberActor = {
  isAuthenticated: true,
  userId: "user-member-1",
  role: ROLES.MEMBER,
  status: "active",
  athleteId: "ath-1",
  coachId: null,
  fullName: "Rania Putri",
};

let savedUrl;
let savedPub;
let savedAnon;

beforeEach(() => {
  savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  savedPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  savedAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  resetDummyStore();
  resetRateLimitStore();
});

afterEach(() => {
  if (savedUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl;
  if (savedPub !== undefined) process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = savedPub;
  if (savedAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = savedAnon;
});

describe("Security Hardening: Rate Limiter & Error Sanitization", () => {
  it("memblokir permintaan berlebih dengan status 429 dan Retry-After", async () => {
    for (let i = 0; i < 3; i += 1) {
      const check = checkRateLimit({ key: "test-ip", limit: 3, windowMs: 60_000 });
      expect(check.allowed).toBe(true);
    }
    const blocked = checkRateLimit({ key: "test-ip", limit: 3, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);

    const res = handleApiError(new RateLimitError("Terlalu sering.", blocked.retryAfterSeconds));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
  });

  it("menyembunyikan detail skema/constraint SQL mentah dari respons API", async () => {
    const res = handleApiError(
      new Error('invalid input syntax for type date: "" on table public.athlete_profiles')
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).not.toContain("athlete_profiles");
    expect(body.error).not.toContain("syntax");
  });
});

describe("Schema Hardening & Edit Profile Bug Fix", () => {
  it("menormalkan dateOfBirth kosong menjadi null dan membuang field sensitif pada athleteSelfUpdateSchema", () => {
    const parsed = athleteSelfUpdateSchema.parse({
      fullName: "Rania Putri",
      dateOfBirth: "",
      phone: "",
      membershipStatus: "suspended",
      coachId: "coach-999",
    });
    expect(parsed.dateOfBirth).toBeNull();
    expect(parsed.phone).toBeNull();
    expect(parsed.membershipStatus).toBeUndefined();
    expect(parsed.coachId).toBeUndefined();
  });

  it("memvalidasi skema update latihan, konten, produk, keranjang, dan bukti bayar", () => {
    expect(trainingUpdateSchema.safeParse({ status: "completed" }).success).toBe(true);
    expect(
      trainingUpdateSchema.safeParse({ startTime: "16:00", endTime: "14:00" }).success
    ).toBe(false);

    expect(
      clubContentSchema.safeParse({
        contentType: "news",
        title: "Pengumuman Resmi",
        body: "Jadwal baru latihan klub.",
        status: "published",
      }).success
    ).toBe(true);

    expect(
      productUpdateSchema.safeParse({ priceIdr: 199000, stockQuantity: 5, isFeatured: true }).success
    ).toBe(true);
    expect(cartMutationSchema.safeParse({ productId: "prod-1", quantity: 0, mode: "set" }).success).toBe(true);
    expect(paymentProofSchema.safeParse({ transferReference: "BCA a.n. Rania 123" }).success).toBe(true);
    expect(
      userManagementSchema.safeParse({
        fullName: "Pelatih Baru",
        email: "pelatih@example.com",
        primaryRole: "coach",
        password: "",
      }).success
    ).toBe(true);
  });

  it("memperbarui profil atlet via repository dengan dateOfBirth null tanpa error", async () => {
    const parsed = athleteSelfUpdateSchema.parse({
      fullName: "Rania Putri Update",
      dateOfBirth: "",
      phone: "081299998888",
    });
    const updated = await updateAthleteForActor(memberActor, "ath-1", parsed);
    expect(updated.fullName).toBe("Rania Putri Update");
    expect(updated.dateOfBirth).toBeNull();
  });

  it("mencegah coach tanpa coachId melihat daftar pelatih dan mengizinkan edit konten & produk admin", async () => {
    const noIdCoach = {
      isAuthenticated: true,
      userId: "user-coach-x",
      role: ROLES.COACH,
      status: "active",
      coachId: null,
    };
    const list = await listCoachesForActor(noIdCoach);
    expect(list).toEqual([]);

    const createdContent = await upsertClubContent(adminActor, {
      contentType: "news",
      title: "Berita Uji",
      body: "Konten awal.",
      status: "draft",
    });
    const editedContent = await upsertClubContent(adminActor, {
      id: createdContent.id,
      contentType: "news",
      title: "Berita Uji Diedit",
      body: "Konten sesudah diedit.",
      status: "published",
    });
    expect(editedContent.title).toBe("Berita Uji Diedit");

    const updatedProd = await updateProductByAdmin(adminActor, "prod-1", {
      priceIdr: 1500000,
      isFeatured: false,
    });
    expect(updatedProd.priceIdr).toBe(1500000);
    expect(updatedProd.isFeatured).toBe(false);
  });
});

describe("SEO & Lokalisasi Bahasa Indonesia", () => {
  it("menghasilkan konfigurasi robots dan sitemap yang memblokir rute privat", () => {
    const r = robots();
    expect(r.rules[0].disallow).toContain("/dashboard/");
    expect(r.rules[0].disallow).toContain("/api/");
    expect(r.sitemap).toContain("/sitemap.xml");

    const s = sitemap();
    expect(s.some((entry) => entry.url.endsWith("/"))).toBe(true);
    expect(s.some((entry) => entry.url.includes("/dashboard"))).toBe(false);
  });

  it("memformat bulan tahun Indonesia dan menerjemahkan enum status ke Bahasa Indonesia", () => {
    expect(formatMonthYearID("2026-12-23T03:00:00Z")).toBe("DESEMBER 2026");
    expect(formatStatusLabelID("pending_payment")).toBe("Menunggu Bayar");
    expect(formatStatusLabelID("published")).toBe("Terbit");
    expect(formatStatusLabelID("completed")).toBe("Selesai");
  });

  it("memverifikasi signature HMAC actor-header dan menolak manipulasi payload", () => {
    process.env.PTM_INTERNAL_ACTOR_SECRET = "test-internal-actor-secret-only";
    const actor = { userId: "user-1", role: ROLES.SUPER_ADMIN, status: "active" };
    const signed = signActorEnvelope(actor);
    expect(signed).toBeTruthy();

    expect(verifyActorEnvelope(signed.payload, signed.signature)).toEqual(actor);
    expect(verifyActorEnvelope(signed.payload, "invalid-sig")).toBeNull();

    const tamperedPayload = Buffer.from(
      JSON.stringify({ actor: { ...actor, role: ROLES.MEMBER }, exp: Date.now() + 10000 })
    ).toString("base64url");
    expect(verifyActorEnvelope(tamperedPayload, signed.signature)).toBeNull();
    delete process.env.PTM_INTERNAL_ACTOR_SECRET;
  });
});
