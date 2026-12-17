import { redirect } from "next/navigation";

export default function NewScoringRedirectPage() {
  redirect("/dashboard/scoring/individu");
}
