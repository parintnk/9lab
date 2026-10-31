"use client";
import { useT } from "@/i18n/client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { authClient } from "@/lib/auth-client";
import { TW_CITIES } from "@/lib/tw";
import { LegalLink, type Legal } from "../_chrome/legal-link";
import { saveProfile, type SaveState } from "./actions";

type Me = {
  lastName?: string | null; firstName?: string | null; contactEmail?: string | null; phoneNumber?: string | null;
  birthday?: string | null; gender?: string | null; city?: string | null; district?: string | null; street?: string | null;
  defaultStoreName?: string | null; newsOptIn?: boolean | null; termsAcceptedAt?: Date | null;
};

const field = "w-full rounded-none border border-neutral-400 px-3 py-2.5 outline-none focus:border-neutral-900 user-invalid:border-red-500";
const label = "mb-1 block text-sm font-medium";

export function ProfileForm({ me, legal }: { me: Me; legal: Legal }) {
  const t = useT();
  const router = useRouter();
  const [state, action, pending] = useActionState<SaveState, FormData>(saveProfile, null);

  return (
    <form action={action} className="mt-6 flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="lastName" className={label}>{t("Last name")} *</label>
          <input id="lastName" name="lastName" defaultValue={me.lastName ?? ""} required maxLength={50} autoComplete="family-name" className={field} />
        </div>
        <div>
          <label htmlFor="firstName" className={label}>{t("First name")} *</label>
          <input id="firstName" name="firstName" defaultValue={me.firstName ?? ""} required maxLength={50} autoComplete="given-name" className={field} />
        </div>
      </div>

      <div>
        <span className={label}>{t("Mobile")}</span>
        {/* Not editable: it's the sign-in identity (WF 3.3 note 5) */}
        <p className="flex justify-between rounded-lg bg-neutral-100 px-3 py-2.5 text-neutral-600">
          {me.phoneNumber && parsePhoneNumberFromString(me.phoneNumber)?.formatInternational()}<span className="text-sm text-green-700">✓ {t("Verified")}</span>
        </p>
      </div>

      <div>
        <label htmlFor="contactEmail" className={label}>{t("Email")} *</label>
        <input id="contactEmail" name="contactEmail" type="email" defaultValue={me.contactEmail ?? ""} required autoComplete="email" className={field} />
      </div>

      <div>
        <label htmlFor="birthday" className={label}>{t("Birthday")} <span className="font-normal text-neutral-500">· {t("for your birthday coupon")}</span></label>
        <input id="birthday" name="birthday" type="date" defaultValue={me.birthday ?? ""} max={new Date().toISOString().slice(0, 10)} className={field} />
      </div>

      <fieldset>
        <legend className={label}>{t("Gender")}</legend>
        <div className="flex gap-4 text-sm">
          {[["female", "Female"], ["male", "Male"], ["none", "Prefer not to say"]].map(([v, lab]) => (
            <label key={v} className="flex items-center gap-1.5">
              <input type="radio" name="gender" value={v} defaultChecked={me.gender === v} /> {t(lab)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className={label}>{t("Address")}</legend>
        <select disabled className={field} aria-label={t("Country")}><option>{t("Taiwan")}</option></select>
        {/* key: React resets forms after an action, and selects don't pick up a new defaultValue otherwise */}
        <select key={me.city ?? ""} name="city" defaultValue={me.city ?? ""} className={field} aria-label={t("City")}>
          <option value="">{t("City / County")}</option>
          {TW_CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input name="district" defaultValue={me.district ?? ""} placeholder={t("District")} maxLength={50} aria-label={t("District")} className={field} />
        <input name="street" defaultValue={me.street ?? ""} placeholder={t("Street address")} maxLength={200} autoComplete="street-address" aria-label={t("Street address")} className={field} />
      </fieldset>

      <div>
        <span className={label}>{t("Default pickup store")}</span>
        {/* ponytail: "Change" opens the 7-ELEVEN store picker (WF 1.7); comes with checkout/logistics */}
        <p className="rounded-lg bg-neutral-100 px-3 py-2.5 text-sm text-neutral-600">
          {me.defaultStoreName ?? t("Chosen at your first 7-ELEVEN checkout")}
        </p>
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="terms" defaultChecked={!!me.termsAcceptedAt} required className="mt-1" />
        <span>{t("I have read and agree to the {terms} and {privacy}.").split(/(\{terms\}|\{privacy\})/).map((part, i) => part === "{terms}" ? <LegalLink key={i} live={legal.terms} slug="terms-of-service">{t("Terms of Service")}</LegalLink> : part === "{privacy}" ? <LegalLink key={i} live={legal.privacy} slug="privacy-policy">{t("Privacy Policy")}</LegalLink> : part)} *</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="newsOptIn" defaultChecked={!!me.newsOptIn} className="mt-1" />
        <span>{t("Send me offers via LINE and email.")}</span>
      </label>

      <button disabled={pending} className="rounded-full bg-neutral-900 py-3 font-medium text-white disabled:opacity-40">
        {pending ? t("Saving…") : t("Save changes")}
      </button>
      <p role="status" className={`text-center text-sm ${state?.error ? "text-red-600" : "text-green-700"}`}>
        {state?.ok ? t("Saved") : state?.error ? t(state.error) : null}
      </p>

      <button type="button" className="text-sm text-neutral-500 underline"
        onClick={async () => { await authClient.signOut(); router.replace("/"); router.refresh(); }}>
        {t("Sign out")}
      </button>
    </form>
  );
}
