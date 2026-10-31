import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { and, count, eq, gt, max } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { toTwMobile } from "./phone";
import { sendSms } from "./sms";

const SMS_PER_PHONE_PER_DAY = 5;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  // Every SMS costs money: per-IP limits here, per-phone 60s cooldown + daily cap in sendOTP.
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/phone-number/send-otp": { window: 60, max: 3 },
      "/phone-number/verify": { window: 60, max: 5 },
    },
  },
  socialProviders: process.env.LINE_CLIENT_ID
    ? { line: { clientId: process.env.LINE_CLIENT_ID, clientSecret: process.env.LINE_CLIENT_SECRET! } }
    : {},
  user: {
    additionalFields: {
      lastName: { type: "string", required: false },
      firstName: { type: "string", required: false },
      // ponytail: user.email holds a placeholder for phone sign-ups (Better Auth needs one); the real one lives here, no email-verify flow needed.
      contactEmail: { type: "string", required: false },
      birthday: { type: "string", required: false }, // YYYY-MM-DD
      gender: { type: "string", required: false }, // female | male | none
      country: { type: "string", required: false, defaultValue: "TW" },
      city: { type: "string", required: false },
      district: { type: "string", required: false },
      street: { type: "string", required: false },
      // input: false = the auth library's own update-user endpoint refuses them. They are written only by server code after the signed
      // store cookie is verified (checkout, /api/member/default-store), and placeOrder trusts them: a member must not be able to forge a store.
      defaultStoreId: { type: "string", required: false, input: false }, // 7-ELEVEN store id from the store picker
      defaultStoreName: { type: "string", required: false, input: false },
      defaultStoreAddr: { type: "string", required: false, input: false },
      newsOptIn: { type: "boolean", required: false, defaultValue: false },
      termsAcceptedAt: { type: "date", required: false },
      tier: { type: "string", required: false, defaultValue: "member", input: false },
      createdVia: { type: "string", required: false, defaultValue: "phone", input: false }, // phone | line | guest
    },
  },
  hooks: {
    // Runs before the OTP is generated: rejecting inside sendOTP would already have replaced the code the user holds.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/phone-number/send-otp") return;
      const phone = String(ctx.body?.phoneNumber ?? "");
      const [{ n, last }] = await db
        .select({ n: count(), last: max(schema.smsLog.createdAt) })
        .from(schema.smsLog)
        .where(and(eq(schema.smsLog.phone, phone), gt(schema.smsLog.createdAt, new Date(Date.now() - 864e5))));
      if (last && Date.now() - last.getTime() < 60_000) throw new APIError("TOO_MANY_REQUESTS", { message: "Wait 60 seconds before requesting another code" });
      if (n >= SMS_PER_PHONE_PER_DAY) throw new APIError("TOO_MANY_REQUESTS", { message: "Too many codes today" });
    }),
  },
  plugins: [
    phoneNumber({
      phoneNumberValidator: (p) => toTwMobile(p) === p, // client must send E.164
      allowedAttempts: 5,
      sendOTP: async ({ phoneNumber, code }) => {
        await db.insert(schema.smsLog).values({ phone: phoneNumber });
        await sendSms(phoneNumber, `[9Lab] Your code is ${code}. Never share it with anyone.`);
      },
      signUpOnVerification: {
        getTempEmail: (p) => `${p.slice(1)}@phone.invalid`,
        getTempName: (p) => p,
      },
    }),
    nextCookies(), // must stay last
  ],
});
