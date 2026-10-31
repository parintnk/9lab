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

  const input = "w-full rounded-none border border-neutral-400 px-3 py-3 text-base outline-none focus:border-neutral-900";
  const button = "w-full rounded-full bg-neutral-900 py-3 font-medium text-white disabled:opacity-40";

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col gap-6 px-5 py-12">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{t("Welcome to 9Lab")}</h1>

      {!e164 ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3">
          <label htmlFor="phone" className="text-sm font-medium">{t("Mobile number")}</label>
          <div className="flex gap-2">
            <span className="flex items-center rounded-none border border-neutral-400 px-3 text-neutral-500">+886</span>
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="912 345 678"
              value={phone} onChange={(e) => setPhone(e.target.value)} className={input} required />
          </div>
          <button disabled={busy} className={button}>{t("Continue")}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <label htmlFor="code" className="text-sm font-medium">{t("Enter the 6-digit code sent to {phone}", { phone: e164 })}</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6}
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className={`${input} text-center text-2xl tracking-[0.5em]`} required autoFocus />
          <button disabled={busy || code.length !== 6} className={button}>{t("Verify")}</button>
          <button type="button" onClick={() => { setE164(null); setCode(""); }} className="text-sm text-neutral-500 underline">
            {t("Change number")}
          </button>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {process.env.NEXT_PUBLIC_LINE_LOGIN === "1" && (
        <button onClick={() => authClient.signIn.social({ provider: "line", callbackURL: next })}
          className="w-full rounded-full bg-[#06C755] py-3 font-medium text-white">
          {t("Continue with LINE")}
        </button>
      )}

      <p className="rounded-lg bg-neutral-100 p-3 text-xs text-neutral-800">
        <b>{t("Scam alert:")}</b> {t("9Lab will never ask for your OTP code or ask you to use an ATM. Call 165 if in doubt.")}
      </p>
    </main>
  );
}
