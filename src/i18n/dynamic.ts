// English strings the code produces without a literal t() call next to them (labels in shared rule files, messages returned by
// server code). Components translate them at display time with t(message). scripts/i18n.mjs reads every quoted string in this
// file, so adding a message here gets it a translation slot. Not imported anywhere at run time.
export const DYNAMIC = [
  // search sort labels (lib/search-core.ts)
  "Best selling", "Top rated", "Newest", "Price: low to high", "Price: high to low",
  // skin types (lib/skin-types.ts)
  "Dry", "Oily", "Combination", "Sensitive", "Acne-prone",
  // review + upload + notify messages (lib/review-core.ts, review-db.ts, upload-image.ts, stock-alert.ts, actions)
  "Upload failed", "Image is too large (max 8 MB)", "Use a JPEG, PNG or WebP image", "That image can't be read", "No file",
  "Sign in required", "Only customers can add photos", "Choose 1 to 5 stars", "Write at least 5 characters", "Keep it under 1000 characters",
  "Up to 4 photos", "Invalid photo", "Product not found", "You've already reviewed this product", "Only customers who bought this can review it",
  "Review not found", "Invalid request", "This product is in stock", "Customer",
  // shipping / invoice / payment labels (lib/shop.ts, checkout-form, order page)
  "7-ELEVEN store pickup", "Home delivery", "Member carrier", "Mobile barcode", "Company Tax ID", "Donate",
  "Credit card", "LINE Pay", "Apple Pay", "ATM transfer · pay within 24 hrs", "ATM transfer",
  // member tabs, coupon tabs/filters, order statuses and steps
  "Profile", "My favorite", "Browsing history", "Back in stock", "My coupon", "Orders",
  "Unclaimed", "Claimed", "History", "All", "Discount", "Free shipping", "Gift",
  "Awaiting payment", "Ordered", "Preparing", "In transit", "Arrived", "Picked up", "Cancelled", "Returned", "Delivered",
  "Male", "Female", "Prefer not to say",
  // order messages (lib/order-admin.ts)
  "Order not found", "This order can't be cancelled online. Please contact us on LINE.", "This order can't be returned online. Please contact us on LINE.",
  // coupon + checkout messages (lib/coupons.ts, member/coupons/actions.ts, checkout/actions.ts)
  "Enter a coupon code", "Invalid coupon", "Sign in first", "Sign in to use a coupon", "This code isn't valid or has expired",
  "This coupon can't be claimed any more", "This coupon can't be used", "This coupon has expired", "This coupon isn't in your wallet or was already used",
  "You've already used this coupon", "The free gift is out of stock", "That coupon isn't available. Remove it and try again.", "That coupon was just used. Remove it and try again.",
  "Please accept the terms", "Paper invoice", "Please choose your pickup store first.", "Store pickup is limited to NT$20,000 per order. Choose home delivery or split the order.", "Please check the highlighted fields", "Your cart is empty", "Order total must be above NT$0",
  "Some items sold out or changed. We've updated your cart — please check the total and try again.",
] as const;
