import { redirect } from "next/navigation";
import { requireUser, getCurrentMembership } from "@/lib/session";
import { RankingSidebar } from "@/components/RankingSidebar";

/** 🏅 랭킹 — 사이드바보다 길게(개인 100명·책 20권·반 전체). 이름을 누르면 그 사람의 기록 */
export default async function RankingsPage({
  searchParams,
}: {
  searchParams: Promise<{ rt?: string; rb?: string }>;
}) {
  const { rt = "group", rb = "rating" } = await searchParams;
  const user = await requireUser("/rankings");
  const membership = await getCurrentMembership(user.id);
  if (!membership) redirect("/groups/search?welcome=1");

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-h">
        <h1>🏅 랭킹</h1>
        <span className="mini">『{membership.group.name}』 · 이름을 누르면 그 사람의 독서 기록을 볼 수 있어요</span>
      </div>
      <RankingSidebar
        groupId={membership.groupId}
        viewerId={user.id}
        classroom={membership.group.classroomMode}
        rt={rt}
        rb={rb}
        full
      />
    </div>
  );
}
