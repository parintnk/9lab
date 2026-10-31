"use client";
import { useT } from "@/i18n/client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { authClient } from "@/lib/auth-client";
import { isDistrictOf } from "@/lib/tw";
import { CityDistrict } from "../_chrome/city-district";
import { StoreStrip } from "../checkout/store-strip";
import { LegalLink, type Legal } from "../_chrome/legal-link";
import { saveProfile, type SaveState } from "./actions";

type Me = {
  lastName?: string | null; firstName?: string | null; contactEmail?: string | null; phoneNumber?: string | null;
  birthday?: string | null; gender?: string | null; city?: string | null; district?: string | null; street?: string | null;
  defaultStoreId?: string | null; defaultStoreName?: string | null; defaultStoreAddr?: string | null; newsOptIn?: boolean | null; termsAcceptedAt?: Date | null;
};

const field = "h-11 w-full rounded-none border border-[#bdbdbd] px-3 text-[13px] outline-none focus:border-neutral-900 user-invalid:border-red-500";
const select = "h-11 w-full rounded-none border border-[#bdbdbd] bg-white px-2.5 text-[13px] outline-none focus:border-neutral-900";
const label = "mb-1.5 block text-[12px] text-[#555]";
const box = "grid size-5 flex-none place-items-center border-[1.5px] border-neutral-900 text-[12px] leading-none text-transparent peer-checked:bg-neutral-900 peer-checked:text-white";
const YEARS = Array.from({ length: new Date().getFullYear() - 1929 }, (_, i) => String(new Date().getFullYear() - i));
const two = (n: number) => String(n).padStart(2, "0");

const KEEP = "9lab:profile"; // unsaved edits survive the trip to NewebPay's store map and back
export function ProfileForm({ me, legal, pickup }: { me: Me; legal: Legal; pickup: boolean }) {
  const t = useT();
  const router = useRouter();
  const [state, action, pending] = useActionState<SaveState, FormData>(saveProfile, null);
  const [by, bm, bd] = (me.birthday ?? "").split("-");
  const [city, setCity] = useState(me.city ?? "");
  const [district, setDistrict] = useState(me.city && me.district && isDistrictOf(me.city, me.district) ? me.district : ""); // older free-text districts start empty
  const [year, setYear] = useState(by ?? "");
  const [month, setMonth] = useState(bm ?? "");
  const [day, setDay] = useState(bd ?? "");
  const birthday = year && month && day ? `${year}-${month}-${day}` : "";
  const [gender, setGender] = useState(me.gender ?? "");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { // back from the store map: put back what was typed (sessionStorage is only readable after hydration)
    let k: Record<string, string | boolean> | null = null;
    try { k = JSON.parse(sessionStorage.getItem(KEEP) ?? "null"); sessionStorage.removeItem(KEEP); } catch { /* nothing kept */ }
    if (!k || !form.current) return;
    const el = form.current.elements;
    for (const n of ["lastName", "firstName", "contactEmail", "street"]) (el.namedItem(n) as HTMLInputElement).value = String(k[n] ?? "");
    for (const n of ["terms", "newsOptIn"]) (el.namedItem(n) as HTMLInputElement).checked = !!k[n];
    setYear(String(k.year ?? "")); setMonth(String(k.month ?? "")); setDay(String(k.day ?? "")); setGender(String(k.gender ?? "")); setCity(String(k.city ?? "")); setDistrict(String(k.district ?? ""));
  }, []);
  const keep = () => { // called just before leaving for the store map
    const f = form.current; if (!f) return;
    const v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement);
    sessionStorage.setItem(KEEP, JSON.stringify({ lastName: v("lastName").value, firstName: v("firstName").value, contactEmail: v("contactEmail").value, street: v("street").value, terms: v("terms").checked, newsOptIn: v("newsOptIn").checked, year, month, day, gender, city, district }));
  };

  return (
    <form ref={form} action={action} className="flex flex-col gap-3.5 px-4 py-5">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="lastName" className={label}>{t("Last name")} *</label>
          <input id="lastName" name="lastName" defaultValue={me.lastName ?? ""} required maxLength={50} autoComplete="family-name" className={field} />
        </div>
        <div className="min-w-0 flex-1">
          <label htmlFor="firstName" className={label}>{t("First name")} *</label>
          <input id="firstName" name="firstName" defaultValue={me.firstName ?? ""} required maxLength={50} autoComplete="given-name" className={field} />
        </div>
      </div>

      <div>
        <span className={label}>{t("Mobile")}</span>
        {/* Not editable: it's the sign-in identity (WF 3.3 note 5) */}
        <p className="flex h-11 items-center justify-between border border-[#ddd] bg-[#f3f3f3] px-3 text-[13px] text-[#666]">
          {me.phoneNumber && parsePhoneNumberFromString(me.phoneNumber)?.formatInternational()}<span className="text-[11px]">✓ {t("Verified")}</span>
        </p>
      </div>

      <div>
        <label htmlFor="contactEmail" className={label}>{t("Email")} *</label>
        <input id="contactEmail" name="contactEmail" type="email" defaultValue={me.contactEmail ?? ""} required autoComplete="email" className={field} />
      </div>

      <div>
        <span className={label}>{t("Birthday")} <span className="text-[#999]">· {t("for your birthday coupon")}</span></span>
        <input type="hidden" name="birthday" value={birthday} />
        <div className="flex gap-2 text-[13px]">
          <select aria-label={t("Year")} value={year} onChange={(e) => setYear(e.target.value)} className={`${select} flex-[1.4]`}><option value="">—</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
          <select aria-label={t("Month")} value={month} onChange={(e) => setMonth(e.target.value)} className={`${select} flex-1`}><option value="">—</option>{Array.from({ length: 12 }, (_, i) => <option key={i}>{two(i + 1)}</option>)}</select>
          <select aria-label={t("Day")} value={day} onChange={(e) => setDay(e.target.value)} className={`${select} flex-1`}><option value="">—</option>{Array.from({ length: 31 }, (_, i) => <option key={i}>{two(i + 1)}</option>)}</select>
        </div>
      </div>

      <fieldset>
        <legend className={label}>{t("Gender")}</legend>
        <div className="flex gap-2 text-[12px]">
          {[["female", "Female"], ["male", "Male"], ["none", "Prefer not to say"]].map(([v, lab]) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="gender" value={v} checked={gender === v} onChange={() => setGender(v)} className="peer sr-only" />
              <span className="block rounded-2xl border border-[#bdbdbd] px-3.5 py-2 peer-checked:border-neutral-900 peer-checked:bg-neutral-900 peer-checked:text-white">{t(lab)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className={label}>{t("Address")}</legend>
        <select disabled className={select} aria-label={t("Country")}><option>{t("Taiwan")}</option></select>
        <div className="flex gap-2">
          <CityDistrict city={city} district={district} className={select} onChange={(c, d) => { setCity(c); setDistrict(d); }} />
        </div>
        <input name="street" defaultValue={me.street ?? ""} placeholder={t("Street address")} maxLength={200} autoComplete="street-address" aria-label={t("Street address")} className={field} />
      </fieldset>

      <div>
        <span className={label}>{t("Default pickup store")}</span>
        {pickup
          ? <StoreStrip store={me.defaultStoreId && me.defaultStoreName ? { id: me.defaultStoreId, name: me.defaultStoreName, addr: me.defaultStoreAddr ?? "", tel: "" } : null} kind="member" beforeLeave={keep} empty={t("Not chosen yet")} />
          : <p className="bg-[#f3f3f3] p-3 text-[13px]">{me.defaultStoreName ?? t("Chosen at your first 7-ELEVEN checkout")}</p>}
      </div>

      <div className="mt-1 flex flex-col gap-3 text-[13px] leading-normal">
        <label className="flex cursor-pointer gap-2.5">
          <input type="checkbox" name="terms" defaultChecked={!!me.termsAcceptedAt} required className="peer sr-only" />
          <i className={`${box} not-italic`}>✓</i>
          <span>{t("I have read and agree to the {terms} and {privacy}.").split(/(\{terms\}|\{privacy\})/).map((part, i) => part === "{terms}" ? <LegalLink key={i} live={legal.terms} slug="terms-of-service">{t("Terms of Service")}</LegalLink> : part === "{privacy}" ? <LegalLink key={i} live={legal.privacy} slug="privacy-policy">{t("Privacy Policy")}</LegalLink> : part)} *</span>
        </label>
        <label className="flex cursor-pointer gap-2.5">
          <input type="checkbox" name="newsOptIn" defaultChecked={!!me.newsOptIn} className="peer sr-only" />
          <i className={`${box} not-italic`}>✓</i>
          <span>{t("Send me offers via LINE and email.")}</span>
        </label>
      </div>

      <button disabled={pending} className="mt-1.5 grid h-12 place-items-center rounded-full bg-neutral-900 text-[14px] font-medium tracking-[.04em] text-white disabled:opacity-40">
        {pending ? t("Saving…") : t("Save changes")}
      </button>
      <p role="status" className={`text-center text-[13px] ${state?.error ? "text-red-600" : "text-neutral-900"}`}>
        {state?.ok ? t("Saved") : state?.error ? t(state.error) : null}
      </p>

      <button type="button" className="mb-4 text-center text-[13px] text-[#555] underline"
        onClick={async () => { await authClient.signOut(); router.replace("/"); router.refresh(); }}>
        {t("Sign out")}
      </button>
    </form>
  );
}
