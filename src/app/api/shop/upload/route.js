import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const ALLOWED_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_BYTES = 3 * 1024 * 1024;

export async function POST(request) {
  try {
    await requireActor(PERMISSIONS.SHOP_PRODUCTS_MANAGE);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "Pilih file gambar produk terlebih dahulu." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WEBP." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar maksimal 3 MB." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Mode demo lokal aktif. Hubungkan Supabase Storage untuk upload foto produk langsung.",
        },
        { status: 400 }
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SECRET_KEY belum terkonfigurasi di server untuk mengunggah foto produk.",
        },
        { status: 500 }
      );
    }

    const admin = createSupabaseAdminClient();
    const buffer = Buffer.from(await file.arrayBuffer());
    const filePath = `catalog/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    const { error: uploadErr } = await admin.storage
      .from("products")
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      throw new Error(uploadErr.message);
    }

    const { data: publicData } = admin.storage.from("products").getPublicUrl(filePath);
    return NextResponse.json({ url: publicData.publicUrl }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
