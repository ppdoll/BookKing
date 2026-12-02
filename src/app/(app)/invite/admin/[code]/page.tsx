import { signOut } from "@/auth";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isExpired } from "@/lib/group-expiry";
import { fmtDateFull } from "@/lib/format";
import { canUseAiConnect } from "@/lib/api-token";
import { acceptAdminInvite } from "@/lib/actions/admin-invite-actions";
import { SubmitButton } from "@/components/SubmitButton";

/** 공동 운영자 초대 — 그룹장이 보낸 링크를 열면 운영자로 합류한다 */
export default async function AdminInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { code } = await params;
  const { error } = await searchParams;
  const user = await requireUser(`/invite/admin/${code}`);

  const group = await prisma.group.findUnique({
    where: { adminInviteCode: code },
    select: { id: true, name: true, isPersonal: true, classroomMode: true, expiresAt: true, adminInviteExpiresAt: true, owner: { select: { name: true } } },
  });
  const valid =
    group && !group.isPersonal && !isExpired(group) && group.adminInviteExpiresAt && group.adminInviteExpiresAt > new Date();
  const already = valid
    ? await prisma.groupMember.findUnique({ where: { userId_groupId: { userId: user.id, groupId: group.id } } })
    : null;

  return (
    <div style={{ maxWidth: 560 }}>
      <div className="page-h">
        <h1>🤝 공동 운영자 초대</h1>
      </div>
      <section className="card">
        {!valid || error === "invalid" ? (
          <>
            <p style={{ margin: 0, fontWeight: 800 }}>이 초대 링크는 쓸 수 없어요</p>
            <p className="mini" style={{ margin: "6px 0 0" }}>
              이미 누군가 사용했거나, 7일이 지났거나, 그룹장이 링크를 없앴어요. 그룹장에게 새 링크를 부탁하세요.
            </p>
          </>
        ) : error === "student" || !canUseAiConnect(user) ? (
          <>
            <p style={{ margin: 0, fontWeight: 800 }}>학생 계정으로는 운영자가 될 수 없어요</p>
            <p className="mini" style={{ margin: "6px 0 0" }}>
              로그아웃한 뒤 선생님 구글 계정으로 다시 로그인해서 이 링크를 여세요.
            </p>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 16 }}>
              <b>『{group.name}』</b>
              {group.owner?.name ? ` (그룹장 ${group.owner.name})` : ""}의 <b>운영자</b>로 함께해요.
            </p>
            <p className="mini" style={{ margin: "8px 0 0", lineHeight: 1.7 }}>
              지금 로그인한 계정: <b>{user.name}</b>
              {user.email && !user.email.endsWith(".local") ? ` (${user.email})` : ""}
              <br />
              운영자는 {group.classroomMode ? "학생 현황·학생별 기록·보고서, 명렬과 학생 비밀번호 관리, 학생 입장 링크·QR," : ""} 글 관리를
              할 수 있어요. 그룹 삭제·만료일·위임·옵션은 그룹장만 해요.
              <br />이 링크는 한 번만 쓸 수 있어요 ({fmtDateFull(group.adminInviteExpiresAt!)}까지).
            </p>
            {already && (
              <p className="mini" style={{ margin: "8px 0 0" }}>
                이미 이 그룹에 들어와 있어요. 누르면 {already.role === "OWNER" ? "그대로 그룹장이에요." : "운영자로 바뀌어요."}
              </p>
            )}
            <form action={acceptAdminInvite} style={{ marginTop: 14 }}>
              <input type="hidden" name="code" value={code} />
              <SubmitButton className="btn pri" pendingText="합류하는 중…">운영자로 함께하기</SubmitButton>
            </form>
            <form
              action={async () => {
                "use server";
                // 다른 계정으로 로그인한 뒤 이 초대 화면으로 돌아온다
                await signOut({ redirectTo: `/login?next=${encodeURIComponent(`/invite/admin/${code}`)}` });
              }}
              style={{ marginTop: 12 }}
            >
              <button type="submit" className="btn sm">🔄 다른 계정으로 로그인</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
