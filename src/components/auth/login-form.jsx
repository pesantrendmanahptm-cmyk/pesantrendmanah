"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { loginSchema } from "@/schemas/auth";
import { ROLES } from "@/lib/permissions/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginClientForm({ showDemoQuickLogin }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");
  const [serverError, setServerError] = useState("");
  const [demoLoadingRole, setDemoLoadingRole] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values) {
    setServerError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Gagal masuk ke akun.");
        return;
      }
      const nextPath =
        redirectTo && redirectTo.startsWith("/dashboard") ? redirectTo : data.redirectTo;
      router.push(nextPath || data.redirectTo);
      router.refresh();
    } catch {
      setServerError("Tidak dapat menghubungi server autentikasi.");
    }
  }

  async function handleDemoQuickLogin(role) {
    setServerError("");
    setDemoLoadingRole(role);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Gagal memulai sesi demo.");
        return;
      }
      router.push(data.redirectTo);
      router.refresh();
    } finally {
      setDemoLoadingRole(null);
    }
  }

  return (
    <div className="w-full max-w-[460px] rounded-[20px] border border-[#e7e6e0] bg-[#ffffff] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <div className="flex size-[40px] items-center justify-center rounded-[10px] bg-[#ffda42]">
          <Image src="/icons/figma/target-dark.svg" alt="" width={20} height={20} />
        </div>
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#b54814]">
            AUTENTIKASI KLUB
          </p>
          <h1 className="text-[24px] font-extrabold tracking-tight text-[#1d221e]">
            Masuk ke PesanTrendManah
          </h1>
        </div>
      </div>

      <p className="mt-2 text-[13px] font-medium text-[#62675d]">
        Gunakan akun terdaftar Anda untuk mengakses dasbor, pencatatan skor, dan toko klub.
      </p>

      {serverError && (
        <div className="mt-4 rounded-[10px] bg-[#fbe9e8] px-3.5 py-2.5 text-[12px] font-bold text-[#a83332]">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 flex flex-col gap-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[12px] font-extrabold text-[#1d221e]"
          >
            Alamat Email
          </label>
          <Input
            id="login-email"
            type="email"
            placeholder="email@contoh.com"
            error={errors.email}
            {...register("email")}
          />
          {errors.email && (
            <p className="mt-1 text-[11px] font-bold text-[#a83332]">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-[12px] font-extrabold text-[#1d221e]"
          >
            Password
          </label>
          <Input
            id="login-password"
            type="password"
            placeholder="Masukkan password"
            error={errors.password}
            {...register("password")}
          />
          {errors.password && (
            <p className="mt-1 text-[11px] font-bold text-[#a83332]">
              {errors.password.message}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" disabled={isSubmitting} className="mt-1 w-full">
          {isSubmitting ? "Memeriksa Akun..." : "Masuk Sekarang"}
          <ArrowRight className="size-4" />
        </Button>
      </form>

      {showDemoQuickLogin && (
        <div className="mt-6 rounded-[14px] border border-[#e7e6e0] bg-[#f6f5f2] p-4">
          <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-[#6b5111]">
            <ShieldCheck className="size-4 text-[#b54814]" />
            Akses Demo Lokal (Data Dummy)
          </div>
          <p className="mt-1 text-[11px] font-medium text-[#62675d]">
            Supabase belum dikonfigurasi. Uji masing-masing role atau login manual dengan email
            demo dan password <code className="font-bold text-[#1d221e]">PesanTrend2026!</code>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button
              variant="dark"
              size="sm"
              disabled={demoLoadingRole !== null}
              onClick={() => handleDemoQuickLogin(ROLES.SUPER_ADMIN)}
            >
              {demoLoadingRole === ROLES.SUPER_ADMIN ? "..." : "Super Admin"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={demoLoadingRole !== null}
              onClick={() => handleDemoQuickLogin(ROLES.COACH)}
            >
              {demoLoadingRole === ROLES.COACH ? "..." : "Pelatih"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={demoLoadingRole !== null}
              onClick={() => handleDemoQuickLogin(ROLES.MEMBER)}
            >
              {demoLoadingRole === ROLES.MEMBER ? "..." : "Anggota"}
            </Button>
            <Button
              variant="subtle"
              size="sm"
              disabled={demoLoadingRole !== null}
              onClick={() => handleDemoQuickLogin(ROLES.GUEST)}
            >
              {demoLoadingRole === ROLES.GUEST ? "..." : "Tamu"}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between border-t border-[#e7e6e0] pt-4 text-[12px] font-semibold text-[#62675d]">
        <Link href="/" className="hover:text-[#1d221e]">
          ← Kembali ke Beranda
        </Link>
        <Link href="/register" className="font-extrabold text-[#b54814] hover:underline">
          Daftar Sebagai Tamu
        </Link>
      </div>
    </div>
  );
}
