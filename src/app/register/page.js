import { RegisterClientForm } from "@/components/auth/register-form";

export const metadata = {
  title: "Daftar Sebagai Tamu",
  description:
    "Daftarkan akun Tamu PesanTrendManah untuk mencoba skoring panahan, melihat jadwal latihan, berbelanja perlengkapan, dan mengajukan diri menjadi anggota klub.",
  alternates: { canonical: "/register" },
};

export default function RegisterPage() {
  return <RegisterClientForm />;
}
