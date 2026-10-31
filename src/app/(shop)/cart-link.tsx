"use client";
import Link from "next/link";
import { BagIcon } from "./_chrome/icons";
import { useT } from "@/i18n/client";
import { useCart } from "./cart-provider";

export function CartLink() {
  const t = useT();
  const { count } = useCart();
  return (
    <Link href="/cart" className="relative grid size-10 place-items-center" aria-label={t("Cart, {n} items", { n: count })}>
      <BagIcon />
      {count > 0 && (
        <span className="absolute top-1 right-0 grid h-4 min-w-4 place-items-center rounded-full bg-neutral-900 px-1 text-[10px] font-semibold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
