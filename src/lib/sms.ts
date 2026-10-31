export async function sendSms(to: string, text: string) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`[sms → ${to}] ${text}`);
    return;
  }
  // ponytail: no provider yet (Mitake 三竹 / Every8d pending 9Lab's choice). Plug the HTTP call in here.
  throw new Error("SMS provider not configured");
}
