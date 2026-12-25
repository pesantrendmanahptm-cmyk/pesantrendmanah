import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { listTrainingSessions } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Badge } from "@/components/ui/badge";
import { formatDateID } from "@/lib/utils/formatters";

export const dynamic = "force-dynamic";

export default async function TrainingDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasActorPermission(actor, PERMISSIONS.TRAINING_READ)) redirect("/unauthorized");
  const { id } = await params;

  const sessions = await listTrainingSessions(actor);
  const session = sessions.find((s) => s.id === id);
  if (!session) redirect("/dashboard/training");

  const isGuestViewer = actor.role === ROLES.GUEST;

  return (
    <WorkspaceShell actor={actor} pageTitle={session.title}>
      <div className="flex flex-col gap-4">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="yellow">{session.discipline}</Badge>
              <h1 className="mt-2 text-[26px] font-extrabold text-[#1d221e]">{session.title}</h1>
              <p className="text-[13px] text-[#62675d]">
                {formatDateID(session.sessionDate)} · {session.startTime}–{session.endTime} WIB ·{" "}
                {session.location}
              </p>
            </div>
            <Link
              href="/dashboard/scoring"
              className="inline-flex h-10 items-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
            >
              {isGuestViewer ? "Coba Skoring Uji Coba" : "Buka Scoring Sesi"}
            </Link>
          </div>
          <p className="mt-3 text-[13px] text-[#1d221e]">{session.description}</p>
        </div>

        {isGuestViewer ? (
          <div className="rounded-[16px] border border-[#ffda42] bg-[#fffdf2] p-5">
            <h2 className="text-[17px] font-extrabold text-[#1d221e]">
              Area Peserta Khusus Anggota Klub
            </h2>
            <p className="mt-1 text-[13px] text-[#62675d]">
              Daftar peserta dan absensi sesi latihan hanya dapat dilihat oleh Anggota resmi dan
              Pelatih PesanTrendManah. Ajukan pendaftaran keanggotaan untuk bergabung dalam sesi ini!
            </p>
            <Link
              href="/dashboard/membership"
              className="mt-3 inline-flex h-10 items-center rounded-[10px] bg-[#1d221e] px-4 text-[13px] font-extrabold text-white"
            >
              Ajukan Jadi Anggota Klub →
            </Link>
          </div>
        ) : (
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
            <h2 className="text-[18px] font-extrabold text-[#1d221e]">
              Daftar Peserta ({session.participants.length})
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {session.participants.map((p) => (
                <div
                  key={p.athleteId}
                  className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[#1d221e]">{p.athleteName}</p>
                    <p className="text-[11px] text-[#62675d]">
                      {p.memberCode} · {p.discipline}
                    </p>
                  </div>
                  <Badge variant={p.attendanceStatus === "present" ? "green" : "yellow"}>
                    {p.attendanceStatus}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
