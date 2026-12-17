import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "PesanTrendManah — Platform Manajemen Klub Panahan Modern",
  description:
    "Platform manajemen klub panahan PesanTrendManah untuk pembinaan atlet, jadwal latihan, Latber, kompetisi, scoring panahan, dan toko perlengkapan klub.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F7F7F5] text-[#171717]">
        {children}
      </body>
    </html>
  );
}
