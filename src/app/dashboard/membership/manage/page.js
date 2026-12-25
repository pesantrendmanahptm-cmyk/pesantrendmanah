import { redirect } from "next/navigation";

export default function MembershipManageRedirectPage() {
  redirect("/dashboard/membership");
}
