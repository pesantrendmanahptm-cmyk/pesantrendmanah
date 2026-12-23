const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL && process.env.NEXT_PUBLIC_APP_URL.startsWith("http")
    ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")
    : "https://pesantrendmanah.vercel.app";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: ["/dashboard/", "/api/", "/unauthorized"],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
