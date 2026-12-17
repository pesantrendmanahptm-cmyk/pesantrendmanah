import { redirect } from "next/navigation";

export default function ShopCartRedirectPage() {
  redirect("/dashboard/shop?cart=1");
}
