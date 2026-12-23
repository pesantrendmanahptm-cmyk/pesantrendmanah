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

const APP_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL && process.env.NEXT_PUBLIC_APP_URL.startsWith("http")
    ? process.env.NEXT_PUBLIC_APP_URL
    : "https://pesantrendmanah.vercel.app";

export const metadata = {
  metadataBase: new URL(APP_BASE_URL),
  title: {
    default: "PesanTrendManah — Platform Manajemen Klub Panahan Modern",
    template: "%s | PesanTrendManah",
  },
  description:
    "Platform manajemen klub panahan PesanTrendManah untuk pembinaan atlet, jadwal latihan, Latber, kompetisi, scoring 10 Ring PERPATRI, dan toko perlengkapan klub.",
  keywords: [
    "PesanTrendManah",
    "klub panahan Pasuruan",
    "panahan Jawa Timur",
    "manajemen klub panahan",
    "scoring panahan PERPATRI",
    "latihan panahan",
    "toko perlengkapan panahan",
  ],
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "PesanTrendManah",
    title: "PesanTrendManah — Platform Manajemen Klub Panahan Modern",
    description:
      "Kelola anggota, pelatih, jadwal latihan, Latber, kompetisi, dan skoring panahan 10 Ring PERPATRI dalam satu platform.",
    images: [
      {
        url: "/images/figma/hero-archery.png",
        width: 720,
        height: 643,
        alt: "Pemanah berlatih di lapangan PesanTrendManah",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PesanTrendManah — Platform Manajemen Klub Panahan Modern",
    description:
      "Platform manajemen klub panahan modern untuk pembinaan atlet, skoring PERPATRI, dan toko perlengkapan klub.",
    images: ["/images/figma/hero-archery.png"],
  },
  alternates: {
    canonical: "/",
  },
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
