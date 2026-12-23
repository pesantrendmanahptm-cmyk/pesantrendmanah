"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { registerSchema } from "@/schemas/auth";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

export function RegisterClientForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      primaryDiscipline: DEFAULT_ARCHERY_DISCIPLINE,
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values) {
    setServerError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Gagal mendaftar.");
        return;
      }
      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server pendaftaran.");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f5f2] px-4 py-10">
      <div className="w-full max-w-[480px] rounded-[20px] border border-[#e7e6e0] bg-[#ffffff] p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex size-[40px] items-center justify-center rounded-[10px] bg-[#ffda42]">
            <Image src="/icons/figma/target-dark.svg" alt="" width={20} height={20} />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#b54814]">
              KEANGGOTAAN KLUB
            </p>
            <h1 className="text-[24px] font-extrabold tracking-tight text-[#1d221e]">
              Daftar Anggota Baru
            </h1>
          </div>
        </div>

        <p className="mt-2 text-[13px] font-medium text-[#62675d]">
          Akun baru otomatis terdaftar sebagai Anggota untuk pencatatan skor, jadwal latihan, dan
          akses toko klub.
        </p>

        {serverError && (
          <div className="mt-4 rounded-[10px] bg-[#fbe9e8] px-3.5 py-2.5 text-[12px] font-bold text-[#a83332]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 flex flex-col gap-3.5">
          <div>
            <label
              htmlFor="register-fullName"
              className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
            >
              Nama Lengkap
            </label>
            <Input
              id="register-fullName"
              placeholder="Contoh: Zaidan Al-Farizi"
              error={errors.fullName}
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="register-email"
                className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
              >
                Email
              </label>
              <Input
                id="register-email"
                type="email"
                placeholder="email@contoh.id"
                error={errors.email}
                {...register("email")}
              />
              {errors.email && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.email.message}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="register-phone"
                className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
              >
                Nomor WhatsApp
              </label>
              <Input
                id="register-phone"
                placeholder="0812xxxxxxxx"
                error={errors.phone}
                {...register("phone")}
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="register-discipline"
              className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
            >
              Disiplin Panahan Utama
            </label>
            <Select id="register-discipline" {...register("primaryDiscipline")}>
              {ARCHERY_DISCIPLINES.map((disc) => (
                <option key={disc} value={disc}>
                  {disc}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="register-password"
                className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
              >
                Password
              </label>
              <Input
                id="register-password"
                type="password"
                placeholder="Minimal 8 karakter"
                error={errors.password}
                {...register("password")}
              />
              {errors.password && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.password.message}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="register-confirmPassword"
                className="mb-1 block text-[12px] font-extrabold text-[#1d221e]"
              >
                Konfirmasi Password
              </label>
              <Input
                id="register-confirmPassword"
                type="password"
                placeholder="Ulangi password"
                error={errors.confirmPassword}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
            {isSubmitting ? "Mendaftarkan Akun..." : "Daftar Menjadi Anggota"}
            <ArrowRight className="size-4" />
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[#e7e6e0] pt-4 text-[12px] font-semibold text-[#62675d]">
          <Link href="/" className="hover:text-[#1d221e]">
            ← Beranda
          </Link>
          <Link href="/login" className="font-extrabold text-[#1d221e] hover:underline">
            Sudah punya akun? Masuk
          </Link>
        </div>
      </div>
    </div>
  );
}
