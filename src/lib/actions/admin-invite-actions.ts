"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser, getCurrentMembership, isOwner, GROUP_COOKIE } from "@/lib/session";
import { canUseAiConnect } from "@/lib/api-token";
import { isExpired } from "@/lib/group-expiry";
import { ROLE } from "@/lib/constants";

/** 공동 운영자 초대 링크 유효 기간 */
const ADMIN_INVITE_DAYS = 7;

/**
 * (그룹장) 공동 운영자 초대 링크 만들기 — 받은 사람은 링크를 열어 운영자로 합류한다.
 * 한 번 쓰면 지워지고, 새로 만들면 예전 링크는 막힌다.
 */
export async function createAdminInvite() {
  const user = await requireUser("/admin/group");
  const membership = await getCurrentMembership(user.id);
  if (!membership || !isOwner(membership.role) || membership.group.isPersonal) redirect("/");

  await prisma.group.update({
    where: { id: membership.groupId },
    data: {
      adminInviteCode: randomBytes(12).toString("base64url"),
      adminInviteExpiresAt: new Date(Date.now() + ADMIN_INVITE_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  revalidatePath("/admin/group");
}

/** (그룹장) 공동 운영자 초대 링크 없애기 */
export async function revokeAdminInvite() {
  const user = await requireUser("/admin/group");
  const membership = await getCurrentMembership(user.id);
  if (!membership || !isOwner(membership.role)) redirect("/");

  await prisma.group.update({
    where: { id: membership.groupId },
    data: { adminInviteCode: null, adminInviteExpiresAt: null },
  });
  revalidatePath("/admin/group");
}

/** 초대 링크를 연 사람이 운영자로 합류 — 이미 그룹원이면 운영자로 올린다(그룹장은 그대로) */
export async function acceptAdminInvite(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const user = await requireUser(`/invite/admin/${code}`);

  const group = await prisma.group.findUnique({ where: { adminInviteCode: code } });
  if (!group || group.isPersonal || isExpired(group) || !group.adminInviteExpiresAt || group.adminInviteExpiresAt < new Date()) {
    redirect(`/invite/admin/${code}?error=invalid`);
  }
  // 학교 모드 학생 계정은 운영자가 될 수 없다
  if (!canUseAiConnect(user)) redirect(`/invite/admin/${code}?error=student`);

  const existing = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId: user.id, groupId: group.id } },
  });
  await prisma.$transaction([
    existing
      ? prisma.groupMember.update({
          where: { id: existing.id },
          data: { role: existing.role === ROLE.OWNER ? ROLE.OWNER : ROLE.ADMIN },
        })
      : prisma.groupMember.create({ data: { userId: user.id, groupId: group.id, role: ROLE.ADMIN } }),
    // 한 번 쓰면 지운다 — 링크가 퍼져도 다른 사람이 운영자가 되지 못하게
    prisma.group.update({ where: { id: group.id }, data: { adminInviteCode: null, adminInviteExpiresAt: null } }),
  ]);

  const store = await cookies();
  store.set(GROUP_COOKIE, group.id, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  redirect("/?joined=admin");
}
