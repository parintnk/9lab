import { parsePhoneNumberFromString } from "libphonenumber-js/max";

// "0912 345 678" / "+886912345678" → "+886912345678"; anything that isn't a Taiwan mobile → null.
// ponytail: TW mobile only, blocks SMS pumping to premium/foreign numbers. Widen if 9Lab ships abroad.
export function toTwMobile(input: string): string | null {
  const p = parsePhoneNumberFromString(input, "TW");
  return p?.isValid() && p.country === "TW" && p.getType() === "MOBILE" ? p.number : null;
}
