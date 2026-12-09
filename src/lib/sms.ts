export async function sendSms(to: string, text: string) {
  // SMS_DRY_RUN=1 lets a staging server log codes like dev does (no provider yet); leave it unset in real production.
  if (process.env.NODE_ENV !== "production" || process.env.SMS_DRY_RUN === "1") {
    console.log(`[sms → ${to}] ${text}`);
    return;
  }
  // ponytail: no provider yet (Mitake 三竹 / Every8d pending 9Lab's choice). Plug the HTTP call in here.
  throw new Error("SMS provider not configured");
}
