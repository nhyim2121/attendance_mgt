"use client";

/** 인쇄할 때 화면 내용을 A4 한 장에 꽉 차게 줄이거나 키운다 (모든 페이지 공용, 레이아웃에 한 번).
 * - 인쇄 버튼에서 고른 방향(<html data-print>), 없으면 문서형(.doc-page)은 A4 세로, 그 밖에는 A4 가로
 * - 여러 장이 맞는 문서(직원별 내역서 여러 명, 첨부 이미지)는 그대로 둔다
 * - 직원별 근태는 한 사람에 두 장(달력 .cal-page + 한 달 전체), 휴가 홈은 두 장(.print-chunk): 가장 긴 장이 A4 한 장에 들어가게
 * - 인쇄 직전에 인쇄 모양(.measuring)으로 바꿔 높이를 재고, 넘치면 너비를 넓혀 가며 한 장에 맞추고, 남으면 1.6배까지 키워 상하좌우 여백 없이 꽉 채운다 */
import { useEffect } from "react";

const MM = 96 / 25.4; // 1mm = px
const MARGIN = 5; // globals.css @page 여백(mm)과 같게
const SAFE = 0.95; // 잰 높이와 실제 인쇄 높이의 차이(글꼴·줄바꿈)를 감안한 여유

export default function PrintFit() {
  useEffect(() => {
    const main = document.querySelector<HTMLElement>("main.main");
    if (!main) return;
    const reset = () => {
      document.documentElement.classList.remove("measuring");
      main.style.zoom = "";
      main.style.width = "";
      for (const k of ["--lz", "--lw", "--pg-w", "--pg-h"]) main.style.removeProperty(k);
    };
    const before = () => {
      reset();
      if (main.querySelector(".org-sheet")) return; // 조직도는 자체 맞춤
      if (main.querySelector("[data-print-own]")) return; // 실제 크기(mm)로 찍는 화면(자리표·명판·환영 화면)은 줄이지 않는다
      if (main.querySelectorAll(".doc-page.person").length > 1 || main.querySelector(".doc-fig")) return; // 여러 장 문서
      document.documentElement.classList.add("measuring");
      // 인쇄 버튼에서 고른 방향 (없으면 문서형은 세로, 그 밖은 가로)
      const pick = document.documentElement.getAttribute("data-print");
      const portrait = main.querySelector(".cal-page") ? true : pick ? pick === "port" : !!main.querySelector(".doc-page");
      const W = ((portrait ? 210 : 297) - 2 * MARGIN) * MM, H = ((portrait ? 297 : 210) - 2 * MARGIN) * MM
        * (Number(main.querySelector<HTMLElement>("[data-fit-safe]")?.dataset.fitSafe) || (main.querySelector(".pw-print") ? 0.98 : SAFE)); // 근무 확인부는 줄 높이가 정해져 있어 여유를 적게, 여러 단 표처럼 한 줄만 넘쳐도 다음 장으로 가는 화면은 data-fit-safe로 더
      // 배율 z로 줄이면 배치 너비는 W/z, 인쇄 높이는 (그 너비에서의 높이) × z. 이것이 H가 되도록 몇 번 맞춘다.
      // 모든 화면(모든 탭)을 한 장에 맞춘다. 종이가 남으면 1.6배까지 키워 상하좌우 여백 없이 꽉 채운다
      const MAX = Number(main.querySelector<HTMLElement>("[data-maxz]")?.dataset.maxz) || 1.6; // 줄이 적은 보고서는 너무 키우지 않는다
      // 배율 z에서의 인쇄 높이: 실제로 그 배율(zoom)을 걸고 눈에 보이는 높이를 잰다. 폭만 바꿔 재고 z를 곱하면, 작게 줄일 때
      // 글자 폭이 꼭 비례하지 않아 인쇄에서 줄바꿈이 더 생겨 한두 줄이 다음 장으로 넘쳤다 (2026-12-21)
      const printed = (z: number) => {
        main.style.width = `${W / z}px`;
        main.style.zoom = String(z);
        // 근태 기입 여러 명: 한 사람이 한 장이므로 가장 긴 한 장을 기준으로 맞춘다
        const pages = main.querySelectorAll<HTMLElement>(".edit-print, .print-chunk");
        const tall = (el: HTMLElement) => el.getBoundingClientRect().height;
        const h = pages.length > 1 ? Math.max(...[...pages].filter((p) => !p.matches(".cal-page")).map(tall)) : Math.max(tall(main), main.scrollHeight * z);
        main.style.zoom = "";
        return h;
      };
      // 한 장에 들어가는 가장 큰 배율을 반씩 좁혀 찾는다. 예전처럼 z = H / 높이를 되풀이하면, 폭이 바뀌며 표 줄바꿈이 달라지는 화면에서
      // 두 값 사이를 오가다 큰 쪽에서 멈춰 두 장으로 넘치거나 작은 쪽에서 멈춰 아래가 비었다 (2026-12-21 사내 행사 명단)
      let z = 1;
      if (printed(1) > 0) {
        if (printed(MAX) <= H) z = MAX;
        else {
          let lo = 0.35, hi = MAX;
          for (let i = 0; i < 14 && hi - lo > 0.004; i++) {
            const mid = (lo + hi) / 2;
            if (printed(mid) <= H) lo = mid; else hi = mid;
          }
          z = lo;
        }
      }
      main.style.width = `${W / z}px`;
      // 문서형 표(.doc-tbl)는 칸 너비가 고정이라, 크게 키우면 배치 폭이 좁아져 시각·글자가 옆 칸으로 넘친다.
      // 넘치는 칸이 없어질 때까지 배율을 조금씩 낮춘다 (2026-11-23 직원별 근태 세로 인쇄 깨짐)
      const cells = [...main.querySelectorAll<HTMLElement>("table.doc-tbl td, table.doc-tbl th")];
      const spills = () => cells.some((c) => c.scrollWidth > c.clientWidth + 1);
      for (let i = 0; i < 20 && z > 0.5 && cells.length && spills(); i++) {
        z *= 0.95;
        main.style.width = `${W / z}px`;
      }
      main.style.zoom = String(z);
      // 직원별 근태: 달력 장(.cal-page)은 종이 한 장을 그대로 채우고 한 달 전체만 배율을 준다. 브라우저 인쇄(Ctrl+P)는 모두 A4 세로,
      // 달력 가로 + 한 달 전체 세로는 [PDF 저장]·[인쇄]가 만드는 PDF에서 (lib/인사노무/printPdf)
      if (main.querySelector(".cal-page")) {
        main.style.zoom = "";
        main.style.width = "";
        main.style.setProperty("--lz", String(z));
        main.style.setProperty("--lw", `${Math.floor(W / z) - 1}px`);
        main.style.setProperty("--pg-w", `${Math.floor(W) - 1}px`);
        main.style.setProperty("--pg-h", `${Math.floor(H * 0.99)}px`);
      }
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", reset);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", reset);
    };
  }, []);
  return null;
}
