"use client";
import { useLocale, useT } from "@/i18n/client";
import { districtsOf, TW_CITIES, TW_DISTRICTS } from "@/lib/tw";

// City / county → district dropdowns (prototype 3.3 address). The district list follows the city and resets when the city changes.
// Labels follow the shop language; the stored district is always the official Chinese name.
export function CityDistrict({ city, district, onChange, required, step, className }: {
  city: string; district: string; onChange: (city: string, district: string) => void; required?: boolean; step?: string; className: string;
}) {
  const t = useT();
  const en = useLocale() === "en";
  return (
    <>
      <select name="city" data-step={step} value={city} onChange={(e) => onChange(e.target.value, "")} required={required} className={className} aria-label={t("City")}>
        <option value="">{t("City / County")}</option>
        {TW_CITIES.map((c) => <option key={c} value={c}>{en ? c : TW_DISTRICTS[c].zh}</option>)}
      </select>
      <select name="district" data-step={step} value={district} onChange={(e) => onChange(city, e.target.value)} required={required} disabled={!city} className={className} aria-label={t("District")}>
        <option value="">{t("District")}</option>
        {districtsOf(city).map((d) => <option key={d.zh} value={d.zh}>{en ? d.en : d.zh}</option>)}
      </select>
    </>
  );
}
