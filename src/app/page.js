import { getCurrentActor } from "@/lib/auth/session";
import { getPublicHomeData } from "@/repositories/public-repository";
import { PublicHomeView } from "@/components/home/public-home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [actor, data] = await Promise.all([getCurrentActor(), getPublicHomeData()]);
  return <PublicHomeView actor={actor} data={data} />;
}
