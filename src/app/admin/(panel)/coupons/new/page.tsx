import { requireAdmin } from "@/lib/admin-auth";
import { giftOptions } from "../gift-options";
import { CouponForm, EMPTY_FORM } from "../coupon-form";

export default async function NewCouponPage() {
  await requireAdmin();
  return <CouponForm initial={EMPTY_FORM} gifts={await giftOptions()} claimed={0} />;
}
