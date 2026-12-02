"use client";

import { useEffect, useRef } from "react";

/** 카카오 애드핏 광고 단위 */
const UNITS = {
  mobileBanner: { id: "DAN-Y4H66Qrl88Tm32AT", w: 320, h: 50 },
  mobileRect: { id: "DAN-EEUpHKsZCcwJkfka", w: 320, h: 100 },
  pcSky: { id: "DAN-m1wdsnTQM5bqsp6P", w: 160, h: 600 },
  pcLeader: { id: "DAN-LqfQVRzfpprO8Ene", w: 728, h: 90 },
} as const;
type Unit = keyof typeof UNITS;

declare global {
  interface Window {
    adfit?: { destroy?: (unit: string) => void };
  }
}

/**
 * 카카오 애드핏 — 화면 폭(상단 메뉴가 바뀌는 900px 기준)에 맞는 광고 하나만 붙인다.
 * 숨겨 둔 광고가 노출로 잡히지 않게 둘 다 넣고 CSS로 숨기지 않는다.
 * 앱 안에서 화면을 옮겨 다녀도 다시 그리도록 스크립트를 광고마다 새로 붙인다.
 * 학교 모드 학생에게도 보인다(사용자 결정). 학교 모드에서 숨기는 것은 서점 구매·구독 제휴 링크뿐이다.
 */
export function AdFit({ pc, mobile }: { pc?: Unit; mobile?: Unit }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const key = window.matchMedia("(min-width: 901px)").matches ? pc : mobile;
    if (!key) return;
    const unit = UNITS[key];

    el.style.minHeight = `${unit.h}px`; // 광고가 뜰 자리를 미리 잡아 화면이 밀리지 않게
    const ins = document.createElement("ins");
    ins.className = "kakao_ad_area";
    ins.style.display = "none";
    ins.setAttribute("data-ad-unit", unit.id);
    ins.setAttribute("data-ad-width", String(unit.w));
    ins.setAttribute("data-ad-height", String(unit.h));
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://t1.kakaocdn.net/kas/static/ba.min.js";
    el.append(ins, script);

    return () => {
      window.adfit?.destroy?.(unit.id);
      el.replaceChildren();
      el.style.minHeight = "";
    };
  }, [pc, mobile]);

  return <div ref={box} className="adslot no-print" aria-label="광고" />;
}
