import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginClientForm } from "@/components/auth/login-form";

export const metadata = {
  title: "Masuk Akun",
  description: "Masuk ke ruang kerja PesanTrendManah sebagai Anggota, Pelatih, atau Super Admin.",
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  const showDemoQuickLogin =
    process.env.NODE_ENV !== "production" && !isSupabaseConfigured();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f5f2] px-4 py-10">
      <Suspense fallback={<div className="text-sm font-semibold text-[#62675d]">Memuat...</div>}>
        <LoginClientForm showDemoQuickLogin={showDemoQuickLogin} />
      </Suspense>
    </div>
  );
}
