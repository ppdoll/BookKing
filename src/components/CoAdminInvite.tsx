import { fmtDateFull } from "@/lib/format";
import { createAdminInvite, revokeAdminInvite } from "@/lib/actions/admin-invite-actions";
import { CopyButton } from "@/components/CopyButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { SubmitButton } from "@/components/SubmitButton";

/** (그룹장) 공동 운영자 초대 — 링크를 받은 사람이 운영자로 합류한다 */
export function CoAdminInvite({
  url,
  expiresAt,
  classroom,
}: {
  /** 지금 살아 있는 초대 주소 (없으면 null) */
  url: string | null;
  expiresAt: Date | null;
  classroom: boolean;
}) {
  const live = url && expiresAt && expiresAt > new Date();
  return (
    <section className="card" style={{ marginTop: 16 }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>🤝 공동 운영자 초대</h3>
      <p className="mini" style={{ margin: "0 0 10px", lineHeight: 1.7 }}>
        함께 운영할 선생님에게 링크를 보내면, 그 사람이 구글 계정으로 로그인해 <b>운영자</b>로 들어와요.
        {classroom
          ? " 운영자는 학생 현황·보고서와 함께 명렬·학생 비밀번호·입장 링크를 관리할 수 있어요."
          : " 운영자는 글 관리와 가입 승인을 할 수 있어요."}{" "}
        그룹 삭제·만료일·위임·옵션은 그룹장만 해요. 링크는 <b>한 번만</b> 쓸 수 있고 7일 뒤 막혀요.
      </p>
      {live ? (
        <>
          <input className="input" readOnly value={url} aria-label="공동 운영자 초대 링크" />
          <p className="mini" style={{ margin: "6px 0 8px" }}>{fmtDateFull(expiresAt)}까지 · 한 사람이 쓰면 바로 사라져요</p>
          <span className="fieldrow" style={{ gap: 8 }}>
            <CopyButton text={url} />
            <form action={revokeAdminInvite} style={{ display: "inline" }}>
              <ConfirmSubmit message="이 초대 링크를 없앨까요? 아직 안 열어 본 사람은 들어올 수 없어요." className="btn sm">
                링크 없애기
              </ConfirmSubmit>
            </form>
          </span>
        </>
      ) : (
        <form action={createAdminInvite}>
          <SubmitButton className="btn sm pri" pendingText="만드는 중…">🔗 초대 링크 만들기</SubmitButton>
        </form>
      )}
      <p className="mini" style={{ margin: "10px 0 0" }}>
        들어온 운영자는 위 <b>그룹원</b> 목록에서 확인하고, 필요하면 <b>운영자 해제</b>나 내보내기를 할 수 있어요.
      </p>
    </section>
  );
}
