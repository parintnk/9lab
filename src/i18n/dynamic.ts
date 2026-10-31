// English strings the code produces without a literal t() call next to them (labels in shared rule files, messages returned by
// server code). Components translate them at display time with t(message). scripts/i18n.mjs reads every quoted string in this
// file, so adding a message here gets it a translation slot. Not imported anywhere at run time.
export const DYNAMIC = [
  // search sort labels (lib/search-core.ts)
  "Best selling", "Top rated", "Newest", "Price: low to high", "Price: high to low",
  // review + upload + notify messages (lib/review-core.ts, review-db.ts, upload-image.ts, stock-alert.ts, actions)
  "Upload failed", "Image is too large (max 8 MB)", "Use a JPEG, PNG or WebP image", "That image can't be read", "No file",
  "Sign in required", "Only customers can add photos", "Choose 1 to 5 stars", "Write at least 5 characters", "Keep it under 1000 characters",
  "Up to 4 photos", "Invalid photo", "Product not found", "You've already reviewed this product", "Only customers who bought this can review it",
  "Review not found", "Invalid request", "This product is in stock", "Customer",
] as const;
