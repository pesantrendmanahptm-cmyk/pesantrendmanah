import { redirect } from "next/navigation";

export default function ScoringStatisticsRedirectPage() {
  redirect("/dashboard/scoring/history");
}
