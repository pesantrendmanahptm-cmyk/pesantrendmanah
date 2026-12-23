import { RegisterClientForm } from "@/components/auth/register-form";

export const metadata = {
  title: "Daftar Anggota Baru",
  description:
    "Daftarkan diri Anda menjadi anggota PesanTrendManah untuk mencatat skor panahan, jadwal latihan, dan akses toko perlengkapan klub.",
  alternates: { canonical: "/register" },
};

export default function RegisterPage() {
  return <RegisterClientForm />;
}
