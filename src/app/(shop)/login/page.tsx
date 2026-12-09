"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { authClient } from "@/lib/auth-client";
import { clearGuest, readGuest } from "@/lib/guest-store";
import { mergeGuest } from "@/lib/merge-guest";

// WF 3.2: one form for sign in and sign up. Mobile → 6-digit SMS code, no password.
export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const t = useT();
  const router = useRouter();
  const next = use(searchParams).next ?? "/";
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"in" | "up">("in");

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    const n = parsePhoneNumberFromString(phone, "TW");
    if (!n?.isValid()) return setError(t("Please enter a valid Taiwan mobile number"));
    setBusy(true);
    setError("");
    const { error } = await authClient.phoneNumber.sendOtp({ phoneNumber: n.number });
    setBusy(false);
    if (error) return setError(error.status === 429 ? t("Please wait a moment before requesting another code") : error.message ?? t("Could not send code"));
    setE164(n.number);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error } = await authClient.phoneNumber.verify({ phoneNumber: e164!, code });
    if (error) {
      setBusy(false);
      return setError(t("Wrong or expired code"));
    }
    if ((await mergeGuest(readGuest())).ok) clearGuest();
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/"; // no open redirect
    // WF 3.2: a new sign-up lands on the profile, unless they came from somewhere specific (e.g. checkout)
    router.replace(safeNext === "/" && !(data?.user as { firstName?: string } | undefined)?.firstName ? "/member" : safeNext);
    router.refresh();
  }

  const button = "grid h-12 w-full place-items-center rounded-full bg-neutral-900 text-[14px] font-medium tracking-[.04em] text-white hover:bg-neutral-700 disabled:opacity-40 lg:bg-[var(--shop-accent)] lg:hover:bg-[var(--shop-accent)] lg:hover:brightness-95";
  const tab = "flex-1 border-b-2 border-transparent py-3 text-center text-[#888] aria-selected:border-neutral-900 aria-selected:font-semibold aria-selected:text-neutral-900 lg:aria-selected:border-[var(--shop-accent)]";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 px-5 py-6 lg:my-16 lg:max-w-md lg:rounded-2xl lg:bg-[var(--shop-card)] lg:p-10">
      <div role="tablist" className="flex border-b border-[#ddd] text-[14px]">
        <button type="button" role="tab" aria-selected={mode === "in"} onClick={() => setMode("in")} className={tab}>{t("Sign in")}</button>
        <button type="button" role="tab" aria-selected={mode === "up"} onClick={() => setMode("up")} className={tab}>{t("Sign up")}</button>
      </div>
      <h1 className="mt-2 text-[22px] font-bold">{mode === "in" ? t("Welcome back") : t("Create your account")}</h1>

      {!e164 ? (
        <form onSubmit={sendCode} className="flex flex-col gap-4">
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-[12px] text-[#555]">{t("Mobile number")}</label>
            <div className="flex h-[46px] items-center border border-[#bdbdbd] text-[13px] focus-within:border-neutral-900 lg:rounded-xl lg:bg-white">
              <span className="flex h-full items-center border-r border-[#ddd] px-3">+886</span>
              <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="912 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-full min-w-0 flex-1 border-none px-3 outline-none" required />
            </div>
            {error && <p role="alert" className="mt-1.5 text-[12px] text-[#b00020]">{error}</p>}
          </div>
          <button disabled={busy} className={button}>{t("Continue")}</button>
          <div className="border border-[#ddd] bg-[#f6f6f6] p-3 text-[12px] leading-normal text-[#444] lg:rounded-xl lg:border-0 lg:bg-white">
            <b className="mb-1 block text-[12px] tracking-[.06em]">{t("NEXT: SMS CODE")}</b>
            {t("Enter the 6-digit code sent by SMS. No password.")}
          </div>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4">
          <div>
            <label htmlFor="code" className="mb-1.5 block text-[12px] text-[#555]">{t("Enter the 6-digit code sent to {phone}", { phone: e164 })}</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="h-[46px] w-full border border-[#bdbdbd] px-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-neutral-900 lg:rounded-xl lg:bg-white" required autoFocus />
            {error && <p role="alert" className="mt-1.5 text-[12px] text-[#b00020]">{error}</p>}
          </div>
          <button disabled={busy || code.length !== 6} className={button}>{t("Verify")}</button>
          <button type="button" onClick={() => { setE164(null); setCode(""); }} className="text-[13px] text-[#555] underline">{t("Change number")}</button>
        </form>
      )}

      {process.env.NEXT_PUBLIC_LINE_LOGIN === "1" && (
        <>
          <div className="flex items-center gap-3 text-[12px] text-[#888]"><i className="h-px flex-1 bg-[#ddd]" />{t("or")}<i className="h-px flex-1 bg-[#ddd]" /></div>
          <button onClick={() => authClient.signIn.social({ provider: "line", callbackURL: next })} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-neutral-900 text-[14px] font-medium">
            <span className="grid size-[22px] place-items-center rounded-md border border-neutral-900 text-[7px] font-bold">LINE</span>{t("Continue with LINE")}
          </button>
        </>
      )}

      <p className="border border-dashed border-[#888] p-3 text-[12px] leading-[1.55] text-[#333] lg:rounded-xl">
        <b>{t("Scam alert:")}</b> {t("9Lab will never ask for your OTP code or ask you to use an ATM. Call 165 if in doubt.")}
      </p>
      <span className="mb-2 text-center text-[11px] leading-normal text-[#777]">{t("By continuing you agree to our Terms of Service and Privacy Policy.")}</span>
    </main>
  );
}
