"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { popupVersion, shouldShowPopup, type Popup } from "@/lib/content-core";

const KEY = "9lab:popup";

// WF 1.1: shown on the first visit, then not for 7 days (and again if the admin rewrites it). A native <dialog>:
// Esc, focus trap and the dark backdrop come for free.
export function WelcomePopup({ popup }: { popup: Popup }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const version = popupVersion(popup);

  useEffect(() => {
    let seen: { at: number; v: string } | null = null;
    try { seen = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { /* a broken value just means "not seen" */ }
    if (shouldShowPopup(seen, Date.now(), version)) ref.current?.showModal();
  }, [version]);

  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), v: version })); } catch { /* private mode: it just shows again */ } };

  return (
    <dialog ref={ref} aria-labelledby="popup-title" onClose={remember}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} // a click on the dark background
      className="m-auto w-[min(92vw,26rem)] rounded-[28px] p-0 backdrop:bg-black/60">
      <div className="relative px-6 pt-12 pb-6 text-center">
        <button type="button" aria-label={t("Close")} onClick={() => ref.current?.close()} className="absolute top-4 right-5 grid size-8 place-items-center text-xl leading-none">×</button>
        <h2 id="popup-title" className="text-lg font-bold">{popup.title}</h2>
        <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-neutral-600">{popup.text}</p>
        <p className="mt-5 text-sm text-neutral-500">{t("Already a member?")} <Link href="/login" onClick={() => ref.current?.close()} className="text-neutral-900 underline">{t("Sign in")}</Link></p>
        <Link autoFocus href={popup.link} onClick={() => ref.current?.close()} className="mt-5 grid h-12 place-items-center rounded-full bg-neutral-900 text-sm font-semibold text-white">{popup.button}</Link>
      </div>
    </dialog>
  );
}
