import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, getCurrentMembership, isAdmin } from "@/lib/session";
import { STATUS, STATUS_LABEL, ROLE, ROLE_LABEL, ratingToStars, type Role, type Status } from "@/lib/constants";
import { fmtDate, fmtDateFull } from "@/lib/format";
import { parseClassNo, roomLabel } from "@/lib/class-no";
import { Stars } from "@/components/Stars";

/**
 * 그룹원 한 명의 독서 기록 — 랭킹에서 이름을 누르면 온다.
 * 지금 그룹에 함께 속한 사람만 볼 수 있고(그룹 최근 기록과 같은 범위),
 * 문장·느낀 점은 싣지 않는다 — 책을 누르면 기록 상세의 비공개 규칙을 그대로 따른다.
 */
export default async function MemberPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const user = await requireUser(`/members/${userId}`);
  const membership = await getCurrentMembership(user.id);
  if (!membership) redirect("/");

  const target = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId, groupId: membership.groupId } },
    include: { user: { select: { name: true } } },
  });
  // 같은 그룹이 아니면(다른 그룹을 고른 상태 등) 랭킹으로
  if (!target) redirect("/rankings");

  const classroom = membership.group.classroomMode;
  const [student, records] = await Promise.all([
    classroom
      ? prisma.classroomStudent.findFirst({
          where: { groupId: membership.groupId, claimedByUserId: userId },
          select: { id: true, classNo: true, nickname: true },
        })
      : null,
    prisma.readingRecord.findMany({
      where: { userId, groupId: membership.groupId, deletedAt: null },
      include: { book: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const name = student?.nickname ?? target.user.name ?? "이름 없음";
  const room = student ? parseClassNo(student.classNo) : null;
  const year = new Date().getFullYear();
  const done = records.filter((r) => r.status === STATUS.DONE);
  const doneThisYear = new Set(done.filter((r) => r.endDate && r.endDate.getFullYear() === year).map((r) => r.bookId)).size;
  const rated = done.filter((r) => r.rating !== null);
  const avgStars = rated.length ? Math.round(ratingToStars(rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) * 10) / 10 : null;
  const roleLabel =
    target.role === ROLE.MEMBER ? null : classroom ? "선생님" : ROLE_LABEL[target.role as Role];

  const groups: { key: Status; emoji: string; pill: string }[] = [
    { key: STATUS.DONE, emoji: "🏆", pill: "p-done" },
    { key: STATUS.READING, emoji: "📖", pill: "p-read" },
    { key: STATUS.WISH, emoji: "🌱", pill: "p-wish" },
  ];

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-h">
        <h1>
          👤 {name}
          {userId === user.id && <span className="mini"> (나)</span>}
        </h1>
        <span className="mini">
          『{membership.group.name}』{room ? ` · ${roomLabel(room)}` : ""}
          {roleLabel && <span className="pill p-read" style={{ marginLeft: 6 }}>{roleLabel}</span>}
        </span>
      </div>

      <p className="fieldrow" style={{ gap: 8, margin: "0 0 14px" }}>
        <Link href="/rankings" className="btn sm">← 랭킹으로</Link>
        {userId === user.id && <Link href="/shelf" className="btn sm">📖 내 책장</Link>}
        {/* 선생님은 문장·감상까지 모아 보는 학생별 기록 화면으로 */}
        {student && isAdmin(membership.role) && (
          <Link href={`/admin/student/${student.id}`} className="btn sm">🧑‍🏫 선생님용 학생 기록</Link>
        )}
      </p>

      <section className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
          {[
            { label: `${year}년 완독`, value: `${doneThisYear}권` },
            { label: "전체 완독", value: `${done.length}권` },
            { label: "독서중", value: `${records.filter((r) => r.status === STATUS.READING).length}권` },
            { label: "평균 별점", value: avgStars !== null ? `★ ${avgStars}` : "-" },
          ].map((c) => (
            <div key={c.label}>
              <div className="mini" style={{ fontWeight: 800 }}>{c.label}</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900 }}>{c.value}</div>
            </div>
          ))}
        </div>
      </section>

      {records.length === 0 ? (
        <section className="card">
          <p className="mini" style={{ margin: 0 }}>아직 이 그룹에 기록한 책이 없어요.</p>
        </section>
      ) : (
        groups.map(({ key, emoji, pill }) => {
          const list = records.filter((r) => r.status === key);
          if (list.length === 0) return null;
          return (
            <section className="card" style={{ marginBottom: 16 }} key={key}>
              <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>
                {emoji} <span className={`pill ${pill}`}>{STATUS_LABEL[key]}</span>{" "}
                <span className="mini">{list.length}권</span>
              </h3>
              {list.map((r) => (
                <div key={r.id} style={{ display: "flex", gap: 12, padding: "8px 0", borderBottom: "1.5px dashed var(--soft-line)" }}>
                  <span className="cover" style={{ width: 34, height: 48, flex: "none" }}>
                    {r.book.thumbnailUrl ? <img src={r.book.thumbnailUrl} alt="" /> : <span className="bk">📕</span>}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <b>
                      <Link href={`/records/${r.id}`} style={{ textDecoration: "underline" }}>{r.book.title}</Link>
                    </b>
                    {r.isPrivate && <span className="mini"> 🔒</span>}
                    <p className="mini" style={{ margin: "2px 0 0" }}>
                      {r.book.author}
                      {r.status === STATUS.DONE && r.endDate && ` · ${fmtDateFull(r.endDate)} 완독`}
                      {r.status === STATUS.READING && r.startDate && ` · ${fmtDate(r.startDate)}부터`}
                    </p>
                    {r.rating !== null && <Stars rating={r.rating} size={12} />}
                  </div>
                </div>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
