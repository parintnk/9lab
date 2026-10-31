# 9Lab Website: บันทึกงาน

เว็บร้านจริงของ 9Lab (สกินแคร์ ไต้หวัน) ออกแบบตาม `../prototype` (WF = `prototype/src/wireframe.html`, เลขหน้า เช่น WF 1.6 อ้างอิงจากที่นั่น)
**อัปเดตไฟล์นี้ทุกครั้งที่ทำงานเสร็จ:** สิ่งที่ทำ, ตัดสินใจอะไร, อะไรค้าง

## วิธีทำงาน
- **เขียน plan ก่อนลงมือทุกครั้ง** (plan mode → ผู้ใช้อนุมัติ → ค่อยเขียนโค้ด) · จบงานแล้วอัปเดตไฟล์นี้
- ทดสอบ e2e ด้วย Playwright กับ dev server + DB จริง (ดัก POST ไป NewebPay แล้วยิง notify ปลอมด้วยคีย์ใน `.env`)

## Stack
Next.js 16 (App Router, `output: standalone`) · React 19 · Tailwind v4 · PostgreSQL 18 + Drizzle · Better Auth (SMS OTP, ลูกค้า) · Zod v4 · **shadcn/ui (base-nova, Base UI) + Recharts (หลังร้าน)** · Docker Compose + Caddy บน VPS
- Next 16 ต่างจากที่คุ้น: อ่าน `node_modules/next/dist/docs/` ก่อนเขียน (`params`/`searchParams` เป็น Promise, ใช้ `PageProps<"/route">`, `refresh()` จาก `next/cache`)

## วิธีรัน (dev)
```bash
cp .env.example .env          # แล้วเติมค่า
docker compose up -d db
npm run db:migrate            # รัน drizzle/*.sql
npm run db:seed               # สินค้าตัวอย่าง (TRUNCATE สินค้า/ตะกร้า/รายการออเดอร์ — dev เท่านั้น)
npm run db:seed:demo          # (ทางเลือก, dev เท่านั้น) ออเดอร์/สมาชิกปลอม 90 วัน ให้ dashboard มีกราฟ — แท็ก 9LDEMO… / demo-* ลบ-สร้างใหม่ได้
npm run admin:create -- you@example.com   # สร้างแอดมิน (ถามรหัสผ่านใน terminal, 12+ ตัว) · รันซ้ำ = รีเซ็ตรหัสผ่าน
npm run dev                   # http://localhost:3000 · หลังร้าน http://localhost:3000/admin
npm test                      # node --test (unit test *.test.ts)
```
- OTP ตอน dev ไม่ส่ง SMS จริง: ดูใน log ของ dev server (`[sms → ...]`) หรือในตาราง `verification`
- แก้ schema: แก้ `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate` (rename คอลัมน์ drizzle-kit จะถามแบบ interactive: ทำเป็น drop + add สองรอบแทน)
- สร้างแอดมินบน prod: `docker compose run --rm migrate node scripts/create-admin.ts you@example.com`
- Deploy: `docker compose --profile prod up -d --build` (migrate → app → caddy HTTPS อัตโนมัติ) · backup: `scripts/backup.sh` ใน cron

## หลักที่ตัดสินใจแล้ว
- **Auth:** เบอร์มือถือไต้หวัน + SMS OTP อย่างเดียว ไม่มีรหัสผ่าน · ยืนยันครั้งแรก = สร้างบัญชีอัตโนมัติ · LINE Login เปิดได้ด้วย env
- **กันสแปม SMS:** รับเฉพาะเบอร์มือถือ TW · ต่อ IP: ส่ง 3/นาที ยืนยัน 5/นาที · ต่อเบอร์: เว้น 60 วิ, 5 ครั้ง/วัน (เช็คใน `hooks.before` ก่อนสร้าง OTP ไม่งั้นรหัสเดิมถูกแทน)
- **Guest:** ตะกร้า/หัวใจเก็บใน localStorage (`9lab:guest`) ไม่ส่งเซิร์ฟเวอร์ · ล็อกอินแล้ว merge เข้า DB (`mergeGuest`)
- **Checkout ต้องล็อกอิน** (WF 1.8): การยืนยัน SMS คือการ "สร้างสมาชิกจากเบอร์ guest" อยู่แล้ว · ติ๊ก terms = บันทึก `termsAcceptedAt` (PDPA)
- **ราคา/สต็อกมาจาก DB เสมอ** ไม่เชื่อ browser · เงินเป็น integer NT$ · แต้ม = ledger (1 แต้ม/NT$100 ของยอดสินค้า)
- **สต็อกตัดตอนจ่ายสำเร็จ** (notify) ไม่ใช่ตอนกดสั่ง → ออเดอร์ค้างไม่กันสต็อก · ข้อเสีย: จ่ายชิ้นสุดท้ายพร้อมกันอาจขายเกิน
- ตะกร้าเกินสต็อกตอน checkout → ปรับจำนวนในตะกร้าให้อัตโนมัติ + แจ้ง แล้วสั่งใหม่ได้
- ค่าส่ง: 7-ELEVEN NT$60 · ส่งบ้าน NT$100 · ฟรีตั้งแต่ NT$1,500 (`src/lib/shop.ts`, ยังไม่มีหลังร้าน)
- เลขออเดอร์: `9L` + YYMMDD (เวลาไต้หวัน) + สุ่ม 5 หลัก

## หลังร้าน (Admin) — `/admin`
- **โครงสร้าง route:** หน้าร้านอยู่ใน `src/app/(shop)/` (header + `CartProvider` ใน `(shop)/layout.tsx`), หลังร้านอยู่ `src/app/admin/` (shell ของตัวเอง) · `layout.tsx` ราก = แค่ `<html>/<body>`
- **UI = shadcn/ui original** (`npx shadcn@latest add …`; ไฟล์ใน `src/components/ui/` ปล่อยตามที่ CLI สร้าง ไม่แก้ และ exclude จาก eslint) · sidebar + breadcrumb + Dashboard bento ทุกอย่างใช้ semantic tokens
  - ข้อควรรู้: CLI รุ่นนี้ใช้แพ็กเกจ npm `cn` (re-export ใน `src/lib/utils.ts`) · `globals.css`: คืน `body { font-family: Arial }` ให้หน้าร้านคงหน้าตาเดิม (admin ใช้ `font-sans` ที่ root ของตัวเอง) · ตั้ง `--chart-1..5` เป็นชุดสีสดของ shadcn (neutral เดิมเป็นเฉดเทา แยกส่วนกราฟไม่ออก) · shadcn ใช้ class `.dark` แทน media query → หน้าร้านเป็นโทนสว่างเสมอ
- **Auth แอดมินแยกจากลูกค้า** (อีเมล + รหัสผ่าน, ไม่ใช้ Better Auth): `admin_user` / `admin_session` / `admin_login_attempt` · scrypt (stdlib) · session = token สุ่ม เก็บ **sha256** ใน DB, cookie httpOnly, SameSite=Lax, **path `/admin`** (ไม่ถูกส่งไปหน้าร้าน), 12 ชม. · ล็อกอินผิด 5 ครั้ง/15 นาที ต่อ email (หรือ 20 ต่อ IP) → ปฏิเสธแม้รหัสถูก
  - **ทุกหน้าและทุก server action/route ของแอดมินต้องเรียก `requireAdmin()` (หรือ `currentAdmin()` ใน route handler) เอง** ไม่พึ่ง layout
  - ceiling: คนนอกยิงผิด 5 ครั้งใส่ email แอดมิน = ล็อกแอดมินตัวจริง 15 นาที (DoS เล็ก ๆ) · แอดมินระดับเดียว ไม่มี audit log · เปลี่ยนรหัสผ่านที่ `/admin/account` (ออกจากระบบอุปกรณ์อื่น)
- **Dashboard** (`src/lib/admin-stats.ts` SQL + `admin-stats-core.ts` ฟังก์ชันบริสุทธิ์มี test): ช่วง 7/30/90 วัน เทียบช่วงก่อนหน้า, วันตามเวลาไต้หวัน · ยอดขาย = `paid→picked_up` เท่านั้น (ไม่นับ pending/cancelled/returned) · KPI 4 ช่อง + Revenue area + Pipeline donut + Top products + Payment/Shipping mix + New members + Recent orders + Low stock + Coupon performance + แจ้งเตือนออเดอร์ค้างจ่าย > 24 ชม.
  - ตรวจแล้ว: ตัวเลข KPI ตรงกับ SQL ที่นับแยก (ยอด 30 วัน, จำนวนออเดอร์, % เปลี่ยน, ต้องส่ง, สมาชิก)
- **รูปอัปโหลด** (`src/lib/uploads.ts`, `POST /admin/upload`, `GET /uploads/<uuid>.webp`): เฉพาะแอดมิน · ตรวจชนิดจาก magic bytes (JPEG/PNG/WebP เท่านั้น — SVG/GIF/PHP ถูกปฏิเสธ) · ≤ 8 MB · sharp หมุนตาม EXIF + ย่อ ≤ 1600px + บันทึกเป็น webp (ไม่เสิร์ฟไบต์ของผู้อัปโหลด) · เสิร์ฟเฉพาะชื่อ uuid.webp (กัน path traversal), cache immutable · เก็บที่ `UPLOAD_DIR` (dev `./uploads`, prod volume `uploads` → `/data/uploads`) · `scripts/backup.sh` tar โฟลเดอร์รูปด้วย
  - component `ImageUploader` (ปุ่ม + preview) ยังไม่ทำ จะทำตอนใช้จริงใน M3 (สินค้า) / M5 (แบนเนอร์)
- **ออเดอร์ (M2)** `/admin/orders` + `/admin/orders/[number]`
  - ลิสต์: แท็บสถานะพร้อมจำนวน (All · To ship · In transit · Arrived · Picked up · Awaiting payment · Cancelled · Refunds needed), ค้นหา `?q=` (เลขออเดอร์/เบอร์/อีเมล/ชื่อ; เบอร์พิมพ์แบบ 0912… ได้ เพราะแปลงเป็น E.164; `%` `_` ถูก escape), แบ่งหน้า 20 แถว, state ทั้งหมดอยู่ใน URL · มือถือซ่อนคอลัมน์ผู้รับ
  - สถานะ (`src/lib/order-flow.ts`, มี test): เดินหน้าเท่านั้น ข้ามขั้นได้ (`paid → preparing → shipping → arrived → picked_up`) · ถอยหลัง/สถานะเดิมถูกปฏิเสธฝั่งเซิร์ฟเวอร์ (ทดสอบด้วยแท็บค้างหน้าเก่า) · `pending_payment → paid` ทำได้ทางเดียวคือ notify จาก NewebPay ที่ตรวจลายเซ็นแล้ว
  - **ยกเลิก** (`src/lib/order-admin.ts`, transaction + ล็อกแถว) ได้เฉพาะ pending_payment / paid / preparing: ถ้าจ่ายแล้ว → คืนสต็อก (รวมของแถม), หักแต้มที่ได้ (ledger ติดลบ), ตั้ง `refund_status = needed` · ปล่อยคูปองกลับทุกกรณี · ส่งแล้วยกเลิกไม่ได้ (ใช้ flow คืนสินค้าแทน ดูหัวข้อ Return flow)
  - **รายการคืนเงิน:** NewebPay ยังไม่มี refund API ในระบบนี้ → ระบบจดไว้ (`refund_status` needed/done), Alert แดงบนหน้าออเดอร์ + แถบเตือนบน Dashboard + แท็บ "Refunds needed" · แอดมินคืนเงินเองที่หลังร้าน NewebPay แล้วกด "Mark refund done"
  - **จ่ายหลังยกเลิก** (เช่นโอน ATM ช้า): `markPaid` ไม่เปลี่ยนสถานะ/ไม่ตัดสต็อก/ไม่ให้แต้ม แต่ตั้ง `refund_status = needed` + เขียนโน้ต "Paid … after the order was cancelled" · ตอบ 200 ให้ NewebPay ไม่ยิงซ้ำ
  - เลขพัสดุ (`logistics_no`) และโน้ตภายใน (`admin_note`) แก้ได้ · ลูกค้าเห็นเลขพัสดุใน Orders ของตัวเอง · Sidebar มี badge จำนวน "to ship"
  - ทุก action เรียก `requireAdmin()` เอง + Zod · ceiling: ไม่มีอีเมล/SMS แจ้งลูกค้าเมื่อสถานะเปลี่ยน (ยังไม่มีผู้ให้บริการ SMS), คืนเงินทำมือ, ไม่มี audit log
- **สินค้า + หมวด (M3)** `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/categories`
  - รายการสินค้า: รูปปก/ชื่อ/หมวด/ช่วงราคา/สต็อก/สถานะ, แท็บ All · Active · Hidden · Low stock (นับตรงกับ SQL), ค้นหา, แบ่งหน้า · แท็ก "Low stock" = **มีตัวเลือกใดตัวเลือกหนึ่ง** ≤ 5 (ใช้กฎเดียวกันทั้งแท็บ, ป้าย และการ์ด Dashboard)
  - สร้างสินค้า → เป็น **ร่าง (Hidden)** เสมอ แล้วไปหน้าแก้ไข · เปิดขายได้เมื่อมีตัวเลือกที่ active ≥ 1 (ตรวจฝั่งเซิร์ฟเวอร์ด้วย)
  - หน้าแก้ไขเป็นการ์ดแยก บันทึกอิสระ: Basics · Photos (อัปโหลดหลายไฟล์, **ลากวางเรียง**, รูปแรก = ปก, ลบ) · Options (แก้ในแถว ราคา/ราคาเทียบ/สต็อก) · Details (accordion เพิ่ม/แก้/**ลากวางเรียง**/ลบ)
  - **ตัวเลือกที่เคยถูกสั่ง ลบจริงไม่ได้** (`order_item.variant_id` ไม่มี cascade) → ซ่อน (`variant.active = false`) และแจ้งในกล่องยืนยัน · ที่ไม่เคยถูกสั่ง → ลบจริง · สินค้าที่เคยถูกสั่ง ลบไม่ได้ ต้อง Hide แทน
  - ตัวเลือกที่ซ่อนหายจาก PDP, ตะกร้า (`priceLines` ทิ้งแถว), ของแถมคูปอง (`giftInfo`), การรวมตะกร้า guest (`mergeGuest`) · ไม่มีตัวเลือก active เลย → PDP ขึ้น "Currently unavailable" (`BuyBox` เดิมจะพังถ้า variants ว่าง)
  - **หมวด:** ซ้อนกันได้ไม่จำกัดชั้น (แสดงเป็นต้นไม้), ตั้งหมวดแม่เป็นตัวเองหรือลูกหลานไม่ได้ (`wouldCycle`), ซ่อน/แสดง, **ลากวางเรียงได้เฉพาะในกลุ่มพี่น้องใต้หมวดแม่เดียวกัน** (วางข้ามครอบครัว = ไม่เกิดอะไร), ลบได้เฉพาะหมวดที่ว่าง (ไม่มีลูก ไม่มีสินค้า)
  - หน้าร้าน: PDP มี**แกลเลอรี** (ปัด scroll-snap + รูปย่อ), accordion อ่านจาก `product_section` · หมวดแม่รวมสินค้าของหมวดย่อย + แถวชิปหมวดย่อย · หมวดที่ซ่อนไม่ขึ้น (สินค้ายังอยู่ใน All)
  - **ลากวาง = `@dnd-kit`** (`_components/sortable.tsx`): ลากด้วยที่จับ (ไอคอน ⠿) ไม่ใช่ทั้งแถว ข้อความในแถวจึงยังแก้ได้ · ใช้ได้ทั้งเมาส์ ทัช และคีย์บอร์ด (โฟกัสที่จับ → Space → ลูกศร → Space) · ส่งลำดับใหม่ทั้งชุดไปเซิร์ฟเวอร์ (`reorderImages/Sections/Categories`) ที่ตรวจว่าเป็นชุดเดิมสลับลำดับเท่านั้น (`isReorder`) จึงเพิ่ม/ทิ้งรายการผ่านการเรียงไม่ได้ · UI อัปเดตทันที ถ้าบันทึกพลาดจะ refresh กลับ · กฎ: `DndContext` ต้องครอบทั้งตาราง ห้ามอยู่ใน `<tbody>` (dnd-kit วาง `<div>` ช่วย screen reader) และต้องมี `id` คงที่
  - รูป: รับเฉพาะ `/uploads/<uuid>.webp` ที่ระบบสร้างเอง — ลอง rewrite request เป็น `https://evil…/x.png` แล้ว action ปฏิเสธ
  - ceiling: ไฟล์รูปที่ลบออกยังค้างในดิสก์ (ไม่มี GC) · ไม่มี bulk edit / import-export · สต็อกตั้งเป็นค่าสัมบูรณ์ (ออเดอร์ที่จ่ายพร้อมกันอาจถูกทับ) ไม่มีประวัติปรับสต็อก · เปลี่ยน slug ไม่มี redirect จากลิงก์เก่า
  - migration `0008_catalog_admin` (ย้ายข้อความ accordion เดิมเป็นแถวใน `product_section` ไม่มีข้อมูลหาย) + `0009_drop_product_text_cols` · `scripts/seed.sql` ปรับให้ใส่ `product_section` · ตรวจแล้วว่า PDP ทั้ง 6 สินค้า (ชื่อ คำอธิบาย accordion ตัวเลือก) **เหมือนเดิมทุกตัวอักษร** ทั้งหลัง migrate และหลัง reseed
- **คูปอง + ตั้งค่าร้าน (M4)** `/admin/settings`, `/admin/coupons`, `/admin/coupons/new`, `/admin/coupons/[id]`
  - **ตั้งค่า** (ตาราง `setting` key → jsonb, migration `0010`): ค่าส่ง 7-ELEVEN / ส่งบ้าน (0–10,000), ยอดส่งฟรี (1–1,000,000), ข้อความ Purchase notice (≤ 2,000 ตัว แสดงเป็นข้อความล้วน เก็บ line break) · ไม่มีแถว/แถวเสีย → ใช้ค่าเริ่มต้นเดิม 60 / 100 / 1,500 (`parseSettings` ทนทุกแบบ ไม่ทำให้ checkout พัง)
  - `FREE_SHIPPING_MIN` และราคาใน `SHIPPING` ถูกเอาออกจาก `shop.ts` → `Rates` + `shippingFee(method, subtotal, rates)` · ยอดจริงคิดที่ `placeOrder` ด้วยค่าสดเสมอ · หน้าตะกร้า/mini cart/PDP อ่านจาก `useCart().rates` (มาจาก layout, ใช้แสดงผลล้วน) · หน้า checkout โหลดค่าสดเอง ไม่พึ่ง layout (layout อาจค้างหลายนาที)
  - **กันยอดคลาดเคลื่อน:** ฟอร์ม checkout ส่ง `expectedTotal` ที่ลูกค้าเห็น ถ้าแอดมินเปลี่ยนค่าส่ง/คูปองระหว่างนั้น เซิร์ฟเวอร์ **ไม่สร้างออเดอร์** ตอบ "Prices changed…" + refresh ให้ยอดใหม่ แล้วลูกค้ากดยืนยันอีกครั้ง (ทดสอบแล้วว่าไม่มีออเดอร์เกิดขึ้น)
  - ออเดอร์เก่าเก็บ `shipping_fee` ที่เคยเก็บจริง ไม่ถูกกระทบ · แต้มยังเป็น 1 แต้ม/NT$100 ของยอดสินค้า (ไม่รวมค่าส่ง)
  - **คูปองหลังร้าน:** สร้าง/แก้/ลบ ครบ 4 ชนิด (amount, percent+เพดาน, ส่งฟรี, ของแถม) · ใช้ได้เฉพาะ Any / 7-ELEVEN / ส่งบ้าน · ขั้นต่ำ · เริ่ม/สิ้นสุด (**เวลาไต้หวัน** ↔ UTC ใน DB, `taipeiInputToDate`) · สวิตช์ "Listed" (ขึ้นแท็บ Unclaimed) vs "Code only" · สวิตช์ Active · ลิสต์มีแท็บ All/Active/Scheduled/Expired/Inactive นับตรง SQL + ค้นหา + ป้ายเตือน "Gift unavailable" · หน้าแก้ไขแสดง Claimed / Used / Discount given
  - กฎ (ใช้ทั้งฟอร์มและเซิร์ฟเวอร์, `src/lib/coupon-admin.ts` มี test): โค้ดตัวพิมพ์ใหญ่/ตัวเลข/`-`/`_` 3–32 ตัว (พิมพ์เล็กได้ ระบบแปลงให้), percent 1–100, สิ้นสุดต้องหลังเริ่ม, ช่องที่ไม่เกี่ยวกับชนิดถูกล้าง (`normalizeInput`) · **แก้โค้ดไม่ได้เมื่อมีคนเก็บแล้ว** · **ลบได้เฉพาะคูปองที่ไม่มีใครเก็บ** (ไม่งั้นปิด Active) · แก้มูลค่าหลังมีคนเก็บ → มีผลกับคนที่เก็บไว้ด้วย (ลูกค้าถูกคิดค่าใหม่ที่ checkout, ทดสอบแล้ว)
  - ซ่อม Dashboard: กราฟ Coupon performance ซ่อนป้ายแกน X ที่ทับกัน (เหลือครึ่งเดียว) → แสดงทุกป้าย (`interval={0}`)
  - ceiling: ตั้งค่าได้เฉพาะค่าส่ง/ยอดส่งฟรี/ข้อความแจ้งเตือน (อัตราแต้ม, ค่าส่งคืน ยังเป็นค่าคงที่) · ค่าส่งเดียวต่อวิธีส่ง (ไม่แยกน้ำหนัก/พื้นที่) · คูปองไม่มีจำกัดจำนวนใช้รวม/ต่อคน · ลิสต์คูปองแสดงสูงสุด 200 · คูปองวันเกิด/LINE friend ยังออกด้วยมือ (ต้องมี cron / LINE OA) · ไม่มี audit log ว่าใครแก้ค่าอะไร
- **เนื้อหาหน้าเว็บ + หน้าแรก (M5)** — migration `0011_content` (+ ข้อมูลเริ่มต้น: เมนูสมาชิก 4 รายการ, ลิงก์ footer 5 รายการ, หน้าตัวอย่าง 6 หน้า (ร่าง), บล็อกหน้าแรก 2 บล็อก)
  - **เปลือกหน้าร้าน** (`(shop)/layout.tsx`, `_chrome/`): แถบประกาศ (เลื่อนทุก 4 วิ, ปุ่ม ‹ ›, หยุดเมื่อ hover/โฟกัส/ลดการเคลื่อนไหว) · ดรอปดาวน์บัญชี WF 3.1 ("Hi, ชื่อ · ระดับ · N points" + เมนูที่แอดมินแก้ได้ + Sign out) · footer ทุกหน้า (ลิงก์ที่แอดมินตั้ง, IG/LINE, ข้อความเตือน 165) · ป๊อปอัปต้อนรับ (`<dialog>` ดั้งเดิม ปิดด้วย ×/Esc/คลิกพื้นหลัง; เฉพาะหน้าแรก และเฉพาะคนที่ยังไม่ล็อกอิน; ไม่แสดงซ้ำ 7 วัน **ต่อเวอร์ชันของข้อความ** — แก้ข้อความแล้วขึ้นใหม่)
  - **หลังร้าน** `/admin/content` (ประกาศ, ป๊อปอัป, โซเชียล, เมนูสมาชิก, ลิงก์ footer; ลากวางเรียง) · `/admin/pages` (สร้าง/แก้/เปิด-ปิด/ลบหน้า) · `/admin/home` (รายการบล็อก ลากเรียง เปิด/ปิด เพิ่ม/ลบ) + `/admin/home/[id]` (ฟอร์มตามชนิด)
  - **หน้าเนื้อหา** `/pages/[slug]`: แสดงเฉพาะหน้าที่ Live (ร่าง = 404) · รูปแบบข้อความง่าย ๆ: บรรทัดว่างแยกย่อหน้า, `## ` หัวข้อ, `- ` รายการ · **ไม่เคยตีเป็น HTML** (`<script>` แสดงเป็นตัวอักษร) · ลิงก์ footer ที่ชี้หน้าที่ยังไม่ Live **ซ่อนเอง** (กัน 404) · หน้าตัวอย่างทั้ง 6 เป็นร่าง เพื่อไม่ให้ข้อความปลอมขึ้นเป็นนโยบายจริง — **9Lab ต้องใส่ข้อความ About / Customer info / Shipping & returns / FAQ / Privacy / Terms เอง แล้วเปิด Live**
  - **หน้าแรก** `(shop)/page.tsx`: บล็อก 5 ชนิด `slides` (hero ปัด + หมุนเองทุก 5 วิ + จุด, หยุดเมื่อ hover/แตะ, รูปแรก `eager`/`fetchpriority=high` ที่เหลือ lazy) · `tiles` (2–3 คอลัมน์; ใช้ทั้ง small banners และ More info) · `products` (ใหม่ล่าสุดอัตโนมัติ หรือเลือกเอง+ลากเรียง, 2–8 ชิ้น) · `feature` (Promotion / Our story) · `categories` (หมวดบนสุดที่ visible) · บล็อกที่ตั้งค่าเสีย **ถูกข้ามและหน้าแรกยังขึ้นปกติ** (หลังร้านมีป้ายเตือนและแก้ได้) · ไม่มีบล็อกที่ visible เลย → แสดงรายการสินค้าเหมือนเดิม · บล็อกใหม่เริ่มเป็นซ่อนเสมอ · หน้าแรกมี `<h1>` ที่ซ่อนด้วยภาพ (sr-only)
  - **ความปลอดภัยของสิ่งที่แอดมินกรอก** (`content-core.ts`, test ครบ): `isSafeLink` รับเฉพาะ path ภายใน หรือ `https://` — ปฏิเสธ `javascript:`, `data:`, `http:`, `//evil.com`, `/\evil.com`, ช่องว่าง/ตัวควบคุม · รูปรับเฉพาะ `/uploads/<uuid>.webp` ของระบบเอง · ทุกอย่างผ่าน Zod ฝั่งเซิร์ฟเวอร์ (ทดสอบด้วยการ rewrite request กลางทางเป็น `javascript:` / `//evil.com` / รูปภายนอก — ถูกปฏิเสธทั้งหมด) · ข้อความทุกช่องแสดงเป็นข้อความล้วน
  - ค่าเก็บใน `setting`: `announcement` / `popup` / `social` (อ่านผ่าน `parseSettings` เดิม ทนข้อมูลเสีย) · ตาราง `nav_link`, `page`, `home_block`
  - **BRAND FILM (วิดีโอแบรนด์) ยังไม่ทำ — ผู้ใช้แจ้งว่าจะใช้ Mux**: ต้องเพิ่มบล็อกชนิด `video` (เก็บ Mux playback ID, เล่นแบบ inline muted ตาม WF 1.2 ข้อ 4) เพิ่มใน `BLOCK_TYPES`/`BlockSchemas`/`DEFAULT_CONFIG` ของ `content-core.ts` + ตัวแก้ใน `block-editor.tsx` + component เล่น (Mux Player) · ยังไม่มีโค้ดวิดีโอใด ๆ ในระบบ
  - ceiling: ไม่มี WYSIWYG/HTML (หน้าเนื้อหาใช้ย่อหน้า/หัวข้อ/รายการ) · ไม่มี scheduled publish ของแบนเนอร์/ประกาศ · ไม่มีหลายภาษาและไม่มีตัวสลับภาษาใน footer (EN/繁中/ไทย/简中 ค้างทั้งโปรเจกต์) · ลิงก์ Terms/Privacy ในหน้า checkout/สมัครยังเป็นข้อความเฉย ๆ (ทำเมื่อ 9Lab มีข้อความจริงให้เปิดหน้า) · รูปที่ถูกถอดจากบล็อกยังค้างในดิสก์ (ไม่มี GC) · ป๊อปอัปแสดงเฉพาะหน้าแรก · ไม่มี audit log
- **แผนทั้งหมด (5 milestone):** M1 รากฐาน+Dashboard ✅ · M2 ออเดอร์ ✅ · M3 สินค้า+หมวด ✅ · M4 คูปอง + ตั้งค่าร้าน ✅ · M5 เนื้อหาหน้าเว็บ + หน้าแรก 1.2 ✅

## คูปอง (WF 1.5 / 1.9 / 3.5)
- 4 ชนิดใน `coupon.kind`: `amount` · `percent` (cap ด้วย `maxDiscount`) · `shipping` (ส่งฟรี) · `gift` (ของแถม = order_item ราคา 0 ของ `giftVariantId`) · เงื่อนไข: `minSpend` (นับยอดก่อนหัก), `shippingOnly`, `startsAt/endsAt`, `active`
- กฎอยู่ที่เดียว: `evaluateCoupon` (`src/lib/coupons.ts`, มี unit test) ใช้ทั้งพรีวิวในตะกร้า/checkout และ `placeOrder` (ผลฝั่งเซิร์ฟเวอร์คือผลจริง)
- **1 ออเดอร์ 1 คูปอง** · ต้องล็อกอินถึงใช้ได้ · พิมพ์โค้ด = เก็บเข้า wallet (`user_coupon`, source `code`) · `claimable` = ขึ้นแท็บ Unclaimed ให้กด Claim, ไม่ใช่ = ต้องกรอกโค้ดเท่านั้น
- **จอง → ใช้จริง:** `placeOrder` จอง (`user_coupon.orderId`), `markPaid` ตั้ง `usedAt` → ออเดอร์ที่ไม่จ่ายไม่กินคูปอง · ceiling: 2 ออเดอร์ค้างใช้ใบเดียวกันแล้วจ่ายทั้งคู่ได้ส่วนลดสองครั้ง
- โค้ดที่เลือกเก็บใน localStorage `9lab:coupon` (แค่ hint) · ตะกร้ายังไม่รู้วิธีส่ง จึงเช็ค `shippingOnly` กับวิธีของคูปองเอง, checkout เช็คกับวิธีจริง
- คูปองตัวอย่าง (seed): `WELCOME100`, `FREESHIP` (7-ELEVEN), `BDAY15`, `GIFTMASK` · seed TRUNCATE variant CASCADE ล้าง coupon/user_coupon/cart/order_item ใน dev ด้วย

## NewebPay (藍新金流) — แทน ECPay
คู่มือทางการ: `../docs/newebpay/` (ดาวน์โหลดจาก https://www.newebpay.com/website/Page/content/download_api)
- **MPG** (NDNF-1.2.6): Version **2.3** · AES-256-CBC/PKCS7 → hex · TradeSha = SHA256 uppercase · unit test เทียบตัวอย่างในคู่มือผ่าน
- Gateway: test `https://ccore.newebpay.com/MPG/mpg_gateway` · prod `https://core.newebpay.com/MPG/mpg_gateway`
- **NotifyURL** (`/api/newebpay/notify`) = ที่เดียวที่ทำให้ออเดอร์ "paid" (ตรวจ sha, MerchantID, ยอดเงิน, กันซ้ำ) · ต้องเข้าถึงได้จากเน็ต port 80/443 (dev ใช้ tunnel)
- **ReturnURL** (`/api/newebpay/return`) = แค่ redirect 303 (POST ข้ามเว็บไม่มี cookie Lax)
- เลือกวิธีจ่ายบนหน้าเรา แล้วเปิดแค่ flag นั้น: CREDIT / LINEPAY / APPLEPAY (เฉพาะ Safari) / VACC (ATM, ExpireDate = พรุ่งนี้) · บัตรกรอกบนหน้า NewebPay เท่านั้น
- 7-ELEVEN: `CVSCOM=1` (取貨不付款, ≤ NT$20,000) ลูกค้าเลือกสาขาบนหน้า NewebPay → สาขากลับมาใน notify
- คู่มือขนส่ง (NDNS 1.0.0): แผนที่สาขา, สร้างใบส่ง, พิมพ์ใบปะหน้า, ติดตาม, แจ้งสถานะอัตโนมัติ — **มีแค่ร้านสะดวกซื้อ ไม่มีส่งบ้าน**
- ทดสอบ e2e แบบจำลอง: ดัก POST ไป ccore แล้วยิง notify/return ปลอมด้วยคีย์ใน `.env` (คีย์ dev ตอนนี้เป็นค่าสุ่ม)

## สถานะ
**เสร็จแล้ว**
- รีวิวสินค้า (WF 1.3): ดาวเฉลี่ย + จำนวนใต้ชื่อสินค้า, ส่วน Reviews (Write a review: ดาว/ข้อความ/รูป ≤4, Filter ดาว/มีรูป/Latest-Highest, View more ทีละ 5), เขียนได้เฉพาะคนที่ซื้อ (ออเดอร์ที่นับยอด) คนละ 1 รีวิวต่อสินค้า, ขึ้นทันที · แอดมิน `/admin/reviews` (Hide/Show/Delete) · `/search` มี Sort Top rated
- ค้นหา (WF 2.4/2.6/2.7): ไอคอน Search ใน header → overlay เต็มจอ (Popular searches ที่แอดมินตั้งที่ `/admin/content`, แนะนำหลังพิมพ์ ≥2 ตัว) → `/search` (Filter หมวด/ราคา/In stock only, Sort 4 แบบ, หน้า no-results)
- หลังร้าน M1: login แอดมิน + shell sidebar (shadcn) + Dashboard bento + endpoint อัปโหลดรูป
- หลังร้าน M2: จัดการออเดอร์ (ลิสต์/ค้นหา/รายละเอียด/เปลี่ยนสถานะ/เลขพัสดุ/ยกเลิก/คืนเงิน)
- หลังร้าน M5: เนื้อหาหน้าเว็บ — แถบประกาศ, ป๊อปอัป, footer, เมนูสมาชิก (dropdown), หน้าเนื้อหา, หน้าแรกแบบบล็อก (5 ชนิด)
- หลังร้าน M4: คูปองหลังร้าน + ตั้งค่าร้าน (ค่าส่ง/ยอดส่งฟรี/Purchase notice) + กันยอดคลาดเคลื่อนตอนจ่าย
- หลังร้าน M3: สินค้า + หมวด (หลายรูป/ตัวเลือก/accordion/หมวดซ้อน, ลากวางเรียง) + แกลเลอรีหน้าร้าน
- Auth: login OTP, member profile (WF 3.2, 3.3)
- สินค้า: list + category (2.5), PDP (1.3), mini cart (1.4), cart + undo (1.5)
- Checkout (1.6+1.9 หน้าเดียว), order complete (1.10), NewebPay notify/return
- ศูนย์สมาชิก: แท็บ Profile / My favorite (3.4, หัวใจ + undo + add all) / My coupon (3.5) / Orders (3.6, แถบสถานะ)
- คูปอง: ช่องโค้ดตะกร้า + checkout, หน้า My coupon (Unclaimed/Claimed/History, กรองชนิด, Redeem, Claim, Use now)

**ค้างรอ 9Lab ตัดสินใจ**
- 7-ELEVEN แบบ B2C 大宗寄倉 (7-11 อย่างเดียว) หรือ C2C 店到店 (7-11/FamilyMart/Hi-Life/OK) → ตอนนี้ไม่ระบุ `LgsType`
- ส่งบ้าน: NewebPay ไม่มี → ใช้ขนส่งไหน (T-Cat / ไปรษณีย์) หรือร้านกรอกเลขพัสดุเอง
- ใบกำกับภาษี: ต้องขอ API ezPay แยก (ตอนนี้เก็บแค่ข้อมูลในออเดอร์)
- ผู้ให้บริการ SMS (Mitake / Every8d) — prod ตอนนี้ throw
- ค่าส่งคืน NT$55 ใครจ่าย · คืนเงินพัสดุไม่มารับยังไง
- บัญชี merchant ทดสอบ NewebPay (MerchantID/HashKey/HashIV)

**งานรอบถัดไป:** (หลังร้านครบแล้ว) ขนส่ง 7-ELEVEN จริง (รอ 9Lab เลือก B2C/C2C), ผู้ให้บริการ SMS จริง, ใบกำกับภาษี ezPay, i18n, วิดีโอ Mux, ค้นหา/รีวิว ตามแผนในหัวข้อ "หลังร้าน" · ทีหลัง: ขนส่ง 7-ELEVEN (NPA-B52/B58) หลัง 9Lab เลือก B2C/C2C

**ยังไม่ได้ทำ**
- คูปองวันเกิดอัตโนมัติ (ต้องมี cron) · คูปอง LINE friend (ต้องมี LINE OA) · จำกัดจำนวนใช้รวมทั้งระบบ · throttle การเดาโค้ด (ตอนนี้ต้องล็อกอินก่อน; เพิ่ม rate limit เมื่อมีโค้ดสั้น)
- skin type / product type ใน Filter, รูปสินค้าจริง (ต้องใช้อัปโหลด), dropdown เขต, วิดีโอแบรนด์ (Mux)
- ยกเลิกออเดอร์ / คืนที่ 7-ELEVEN (ต้องใช้ API คืนเงิน NewebPay)
- ขนส่ง: สร้างใบส่ง + รับสถานะ (NPA-B52/B58) → อัปเดตแถบสถานะ Orders
- หลังร้านครบทั้ง 5 milestone แล้ว (login, Dashboard, ออเดอร์, สินค้า, หมวด, คูปอง, ตั้งค่า, เนื้อหา, หน้าเนื้อหา, หน้าแรก) · อีเมล/SMS แจ้งลูกค้า
- Browsing history / Back in stock, LINE OA, i18n (EN/TH/繁中/简中)

## ก่อนขึ้น production (เช็กลิสต์)
`npm run build` ผ่านแล้ว (2026-10-31, ทำสำเนาไปบิลด์เพื่อไม่ชน dev server) · Docker/Caddy/backup มีไฟล์ครบ (`docker-compose.yml` profile `prod`, `Caddyfile`, `scripts/backup.sh`)
- **ต้องให้ 9Lab/ผู้ให้บริการ:** โดเมน + DNS · NewebPay merchant จริง (MerchantID/HashKey/HashIV + ตั้ง NotifyURL/ReturnURL เป็นโดเมนจริง, `NEWEBPAY_GATEWAY` เป็น core.newebpay.com) · ผู้ให้บริการ SMS (prod ตอนนี้ throw) · เนื้อหา Terms/Privacy/About/FAQ/Shipping จริงแล้วเปลี่ยนหน้าเป็น Live · รูปสินค้าจริง · ตัดสินใจ 7-ELEVEN B2C/C2C · ใบกำกับภาษี ezPay · ตรวจคำแปล 繁中
- **ตั้งค่าเอง:** `.env` (`BETTER_AUTH_SECRET`, `POSTGRES_PASSWORD`, `BETTER_AUTH_URL`, `DOMAIN`) · สร้างแอดมินจริง `npm run admin:create` (รหัสผ่าน dev `dev-admin-password-1` ห้ามใช้บน prod) · ลบข้อมูลทดสอบ (ออเดอร์/คูปองเดโม `9LDEMO*`) · ตั้ง cron สำรอง `scripts/backup.sh`
- **ยังไม่ทำ:** อีเมล/SMS แจ้งลูกค้า, วิดีโอแบรนด์ (Mux — ต้องมีบัญชี), dropdown เขต (ต้องใช้รายการ ~370 เขตจากแหล่งทางการ), Notify me ส่งจริง

## บันทึกรายรอบ
- **2026-10-30** scaffold, auth OTP, member profile, สินค้า + ตะกร้า, ย้าย ECPay → NewebPay, checkout + notify, ศูนย์สมาชิก (favorites/orders), ตรวจโค้ด NewebPay กับคู่มือทางการ (Version 2.0 → 2.3, ลบ LoginType), แก้บั๊กตะกร้าเกินสต็อก
- **2026-10-30 (รอบ 2)** ระบบคูปองครบ 4 ชนิด: schema `0005_coupons`, `evaluateCoupon` + test, wallet/redeem/claim, ตะกร้า + checkout, หน้า My coupon, seed · e2e ผ่าน (เกณฑ์ขั้นต่ำ, ของแถมตัดสต็อกตอนจ่าย, ใช้ซ้ำไม่ได้, ปลอม field coupon ถูกปฏิเสธ, FREESHIP เฉพาะ 7-ELEVEN) · เพิ่ม `NOTES.md` + กฎใน `CLAUDE.md`
- **2026-10-30 (รอบ 3, หลังร้าน M1)** ติดตั้ง shadcn (ตรวจหน้าร้านก่อน/หลังด้วย screenshot: เหมือนเดิม), แยก route group `(shop)` / `admin`, auth แอดมินแยก (migration `0006_admin_auth`) + script `admin:create` + ล็อกเอาต์กันเดารหัส, shell sidebar + breadcrumb, Dashboard bento 13 ช่อง พร้อมกราฟ 9 ตัว, `db:seed:demo`, อัปโหลดรูป (volume + backup) · unit test 25 ข้อ · e2e: ล็อกอิน/ล็อกเอาต์/ล็อกเอาต์ซ้ำ, ไฟล์ปลอมถูกปฏิเสธ, path traversal 404 · แก้ระหว่างทาง: ฟอร์มล็อกอินล้างอีเมลหลังผิด (คืนค่าอีเมลกลับ), ฟอนต์ shadcn อ้างอิงตัวเอง (`--font-sans: var(--font-sans)`)
- **2026-10-31 (รอบ 4, หลังร้าน M2)** ออเดอร์: migration `0007_order_admin` (`admin_note`, `refund_status`), `order-flow.ts` + test, `order-admin.ts` (ย้ายสถานะ/ยกเลิก/เลขพัสดุ/โน้ต/คืนเงิน), หน้า list + detail (shadcn Tabs/Table/Pagination/AlertDialog/Alert), badge ใน sidebar, แถบเตือนคืนเงินบน Dashboard, `markPaid` รับเคสจ่ายหลังยกเลิก · unit test 31 ข้อ · e2e (flow จริง ลูกค้าสั่ง+คูปองของแถม+จ่ายด้วย notify ปลอม แล้วแอดมินจัดการ) 45 เช็คผ่าน: ค้นหา/ตัวกรอง/จำนวนแท็บตรง SQL, แท็บค้างหน้าเก่าถูกเซิร์ฟเวอร์ปฏิเสธ, ยกเลิกแล้วสต็อก+แต้ม+คูปองกลับ, จ่ายหลังยกเลิกไม่ตัดสต็อก/ไม่ให้แต้ม, ลูกค้าเข้า `/admin` ไม่ได้
- **2026-10-31 (รอบ 5, หลังร้าน M3)** สินค้า + หมวด + แกลเลอรีหน้าร้าน + ลากวางเรียง (dnd-kit): migration `0008`/`0009`, `catalog-admin.ts` (กฎบริสุทธิ์ + test), `catalog-db.ts`, actions, หน้า list/new/edit/categories, `ImageUploader` · unit test 38 ข้อ · e2e (แอดมิน + หน้าร้าน + ลูกค้าซื้อจริง) 53 เช็คผ่านและ console ไม่มี error: สร้างสินค้า→อัปโหลดรูป (ไฟล์ปลอมถูกปฏิเสธ, URL ภายนอกถูกปฏิเสธ)→ตัวเลือก→accordion→เปิดขาย, แก้ราคา → ตะกร้า/checkout/ยอด NewebPay `Amt` ตรงราคาใหม่, ซ่อน/ลบตัวเลือก, หมวดซ้อน, ลากวางด้วยเมาส์และคีย์บอร์ด · แก้ระหว่างทาง: แท็บ Low stock นับผิดเพราะ subquery ไม่ระบุตาราง (เขียน SQL ให้ชัด), `uploads.ts` ดึง `node:crypto` เข้า client bundle (แยก `upload-name.ts`), `Button render={<Link/>}` ต้อง `nativeButton={false}`, `DndContext` ใน `<tbody>` ทำ HTML ผิด · หมายเหตุทดสอบ: Playwright `screenshot()` ฉีด `caret-color` ใส่ input ระหว่าง hydrate ทำให้ขึ้น hydration warning ปลอม ใช้ `caret: "initial"`
- **2026-10-31 (รอบ 6, หลังร้าน M4)** ตั้งค่าร้าน (migration `0010_settings`, `settings-core.ts` + `settings.ts`), ย้ายค่าส่งไป `Rates` ทุกจุด, `expectedTotal` กันยอดคลาด, คูปองหลังร้าน (`coupon-admin.ts` + `coupon-admin-db.ts` + actions + list/new/edit), sidebar Coupons/Settings · unit test 54 ข้อ · e2e M4 59 เช็คผ่าน console ว่าง (ตั้งค่า→หน้าร้านทุกจุดตาม→NewebPay Amt ตรง, ขอบ 1,990/2,000, ยอดเปลี่ยนระหว่างกดจ่ายไม่สร้างออเดอร์, คูปอง 4 ชนิดสร้าง/เก็บ/ใช้/แก้/ลบ, ค่าผิดถูกปฏิเสธ) · regression: e2e ออเดอร์ 43 + สินค้า 53 ผ่านด้วยค่าเริ่มต้น · แก้ระหว่างทาง: `parseSettings` ล้มถ้าตารางไม่ใช่ object (ทำให้ทนทาน), ป้ายกราฟคูปองบน Dashboard หาย · หมายเหตุทดสอบ: ช่อง number ที่มี `min/max/step` ถูกเบราว์เซอร์ดักก่อนถึงกฎของเรา (ถอด attribute ออกเพื่อทดสอบฝั่งเซิร์ฟเวอร์), jsonb จัดเรียงคีย์ใหม่, `waitForSelector` จับ toast ซ้ำที่ซ่อนอยู่ (ตรวจจากข้อความใน DOM/DB แทน)
- **2026-10-31 (รอบ 7, หลังร้าน M5 — ปิดแผน 5 milestone)** 5a เปลือกหน้าร้าน (ประกาศ/ป๊อปอัป/footer/เมนูสมาชิก), 5b หน้าเนื้อหา, 5c หน้าแรกแบบบล็อก · migration `0011_content` · `content-core.ts` (กฎบริสุทธิ์) · unit test 64 ข้อ · e2e: 5a 40 + 5b 17 + 5c 38 เช็คผ่านและ console ว่าง · regression ทั้งหมดผ่านหลัง layout หน้าร้านเปลี่ยน (ออเดอร์ 43, สินค้า 53, คูปอง/ตั้งค่า 59) · แก้ระหว่างทาง: `go()` ของแถบประกาศเขียนวุ่น, ไทล์ไม่มีรูปแสดงข้อความ "IMG" ให้ screen reader, หน้าแรกไม่มี `<h1>`, ส่วนแรกชิดติด header, footer เยื้องกว่าเนื้อหา, "1 points" → "1 point"
- **2026-10-31 (แก้ดีไซน์)** `/admin/content` จัดเป็น bento grid 6 คอลัมน์ (ประกาศ 4 + Social 2, ป๊อปอัป 3 + เมนูสมาชิก 3, footer เต็มแถว) แทนคอลัมน์เดียว · ตรวจแค่ tsc/eslint ยังไม่ได้ดู screenshot (เบราว์เซอร์ Playwright หาย: ต้อง `npx playwright install`)
- **2026-10-31 (bento ต่อ)** `/admin/settings` เป็น 2 คอลัมน์ (Shipping | Purchase notice), `/admin/home` เป็น Sections (2/3) + Add a section (1/3) · ตรวจด้วย screenshot จริงแล้ว (ติดตั้ง Playwright chromium ใหม่) + tsc/eslint ผ่าน
- **2026-10-31 (bento หน้าแก้ไข)** แก้ไขสินค้า: Basics | Photos เคียงกัน, Options และ Details เต็มแถว · แก้ไขคูปอง: ฟอร์ม 2/3 + สถิติ 1/3 (บนจอเล็กสถิติขึ้นก่อน) · ตรวจ screenshot + tsc/eslint ผ่าน · หน้า Page/ตัวแก้ไขบล็อกยังคอลัมน์เดียว (เป็นฟอร์มข้อความยาว)
- **ค้างไว้ (user สั่ง note)** bento ยังไม่ทำ: หน้าแก้ไข Page (`/admin/pages/[id]`) และตัวแก้ไขบล็อกหน้าแรก (`/admin/home/[id]`) ยังคอลัมน์เดียว (max-w-3xl) · งานถัดไปที่รอ 9Lab: 7-ELEVEN จริง (เลือก B2C/C2C), SMS จริง, ข้อความหน้า Privacy/Terms, วิดีโอ Mux
- **2026-10-31 (Terms/Privacy links)** checkbox ยอมรับเงื่อนไขใน checkout และหน้า member ลิงก์ไป `/pages/terms-of-service` และ `/pages/privacy-policy` (เปิดแท็บใหม่) เฉพาะเมื่อหน้านั้น Live — ถ้ายังเป็นร่างเป็นข้อความเฉยๆ (`liveLegal()` ใน `content.ts`, `_chrome/legal-link.tsx`) · e2e: ร่าง=ไม่มีลิงก์, Live=มีทั้งสองลิงก์ทั้งสองหน้า, console ว่าง · ข้อความ checkbox ในหน้า member เปลี่ยนจาก "Membership Terms…Terms of Use" เป็น "Terms of Service and Privacy Policy" ให้ตรงกับหน้าที่มีจริง
- **2026-10-31 (ค้นหา)** ไม่มี migration · `search-core.ts` (parse query, `likePattern` escape `%_\`, `sortCards`) + test · `catalog.ts`: `searchCards` (ILIKE ชื่อ/คำอธิบาย/ชื่อหมวด; Best selling = ยอดขายจากออเดอร์ `COUNTED`), `suggest` · `/api/search/suggest` (public อ่านอย่างเดียว) · `search-overlay.tsx`, `/search` (Filter = GET form) · setting `popular` + การ์ด Popular searches ใน `/admin/content` · e2e 32/0
  - **Ceiling:** ILIKE ไม่มี index (ใส่ pg_trgm เมื่อสินค้าเป็นพัน) · ไม่มี typo tolerance · ไม่มี Top rated / skin type / product type (หมวดแทน product type) · ไม่มี Notify me (ต้องมีระบบแจ้งเตือนจริง) · ไม่เก็บ search analytics
- **2026-10-31 (รีวิว)** migration `0013_reviews` (ตาราง `review`: unique user+product, check rating 1–5, `hidden`) · `review-core.ts` + test (parse query, summarize, reviewerName, canReview, reviewProblem) · `review-db.ts` (reviewAccess, listReviews, createReview, ratingsFor) · แยก `lib/upload-image.ts` (`saveImage`) ใช้ร่วม `/admin/upload` กับ `/api/review-upload` (ต้อง login + เคยมีออเดอร์ที่นับยอด) · PDP: `reviews.tsx`, `write-review.tsx`, `actions.ts` · `/admin/reviews` + เมนู Reviews · `sortCards` เพิ่ม `top` · unit 74 · e2e 45/0 + regression ค้นหา 32/0
  - **Ceiling:** แก้/ลบรีวิวตัวเองไม่ได้ · ไม่มีร้านตอบกลับ · ไม่ล้างรูปกำพร้า (อัปแล้วไม่ส่งรีวิว) · "ซื้อแล้ว" ตรวจตอนเขียนครั้งเดียว ไม่รอ arrived · การ์ดสินค้าไม่แสดงดาว · ไม่กรองคำหยาบอัตโนมัติ (แอดมินซ่อนเอง) · ไม่มีป้ายรีวิวใหม่ใน sidebar/Dashboard
- **2026-10-31 (ฝั่งลูกค้า รอบ A: UI ตาม prototype)** แผนใหญ่ของฝั่ง user = A UI → B ลูกค้ายกเลิกออเดอร์ → C แก้/ลบรีวิวตัวเอง + Browsing history → D Notify me + ดาวบนการ์ด → E Add-on deals (แผนแยก) · รอบ A ทำแล้ว: ฟอนต์ IBM Plex (Sans + Thai + Mono) เฉพาะหน้าร้าน (`(shop)/layout.tsx`), header ใหม่ (hamburger → `menu-drawer.tsx` หมวดซ้อนชั้น, โลโก้ 9LAB กลาง, ไอคอน user/bag/search, แถบ INSTAGRAM + "SCIENCE IN EVERY DROP"), `_chrome/icons.tsx`, `_chrome/section-title.tsx` (หัวข้อใหญ่ตัวพิมพ์ใหญ่ + `pillOutline`), การ์ดสินค้า/บล็อกหน้าแรก (hero 4:5 + จุดแท่ง, หมวดวงกลม, View all แบบ pill, Feature กึ่งกลาง) และหัวข้อหน้า list/search/cart/checkout/login/member/pages · ไม่แตะ logic/DB · ตรวจ: tsc/eslint, e2e cart/checkout/orders/legal/search 32/reviews 45 ผ่าน (สคริปต์ search/reviews ปรับ selector การ์ด), screenshot มือถือ+เดสก์ท็อป
  - **Ceiling:** ยังไม่มีรูปสินค้าจริง (placeholder เทา) · เดสก์ท็อปขยายจากมือถือ ไม่ออกแบบใหม่ · ปุ่ม/ฟอร์มในหน้า cart/checkout/member ยังใช้สไตล์เดิม (ปรับเฉพาะหัวข้อ) — ถ้าผู้ใช้ชี้จุดที่ยังไม่โอเค จะปรับต่อ
- **2026-10-31 (ฝั่งลูกค้า รอบ B: ลูกค้ายกเลิกออเดอร์เอง)** `canCancelByCustomer` (paid | preparing) + test · `cancelOrder(number, asCustomer?)` ใช้ logic เดิม (คืนสต็อก/แต้ม/คูปอง, `refund_status=needed`) และตรวจเจ้าของ+สถานะใน transaction · `cancelOwnOrderAction` + `cancel-button.tsx` (ยืนยันก่อน) ในหน้า Orders + ข้อความสถานะคืนเงิน · e2e `cancel.mjs` 16/0 (ออเดอร์คนอื่น/ shipping / pending ถูกปฏิเสธแม้ปลอม request, กดซ้ำไม่คืนสต็อกซ้ำ) · unit 75
  - **Ceiling:** ไม่ให้ยกเลิกออเดอร์ที่ยังไม่จ่าย (กัน notify มาช้า — หมดอายุเอง) · ไม่มีอีเมล/SMS แจ้ง · คืนเงินทำมือเหมือนเดิม
- **2026-10-31 (ฝั่งลูกค้า รอบ C: แก้/ลบรีวิวตัวเอง + Browsing history)** รีวิว: `myReview`/`updateReview`/`deleteOwnReview` (จับคู่ user+product เท่านั้น, ใช้ `reviewProblem` เดิม, แก้แล้วรีวิวที่ร้านซ่อนยังซ่อนอยู่, ลบแล้วเขียนใหม่ได้) + `updateReviewAction`/`deleteReviewAction` + ฟอร์มโหมดแก้ใน `write-review.tsx` · Browsing history: `history-core.ts` + test (ล่าสุด 20, ไม่ซ้ำ, parse ทน junk), `track-view.tsx` บันทึกใน localStorage (`9lab:history`), แท็บ "Browsing history" ที่ `/member/history` (+ปุ่ม Clear) ดึงการ์ดผ่าน `/api/products/cards?ids=` (public อ่านอย่างเดียว, ข้ามสินค้าที่ปิด, สูงสุด 20) · unit 77 · e2e `selfrev.mjs` 18/0 + reviews 45/0
  - **Ceiling:** history เก็บในเบราว์เซอร์เดียว ไม่ซิงก์ข้ามเครื่อง · ดูได้เฉพาะผู้ล็อกอิน (แท็บอยู่ใน Member) · แก้รีวิวไม่มีประวัติการแก้ · รูปที่ถอดออกจากรีวิวยังค้างบนดิสก์
- **2026-10-31 (ฝั่งลูกค้า รอบ D: Notify me + ดาวบนการ์ด)** ไม่มี migration — ใช้ตาราง `stock_alert` ที่มีอยู่ (ต่อ variant, channel `app` = โชว์ในแท็บ ไม่ส่ง LINE/SMS) · `lib/stock-alert.ts` (`subscribe` สมัครทุก variant ของสินค้าได้เมื่อหมดจริงเท่านั้น, `unsubscribe`, `alertedProductIds`) · PDP: ทุก variant หมด → ปุ่ม NOTIFY ME แทน Add to cart (`notify-me.tsx`, ยังไม่ล็อกอิน → ลิงก์ login) · แท็บ "Back in stock" ที่ `/member/back-in-stock` ป้าย BACK! เมื่อมีของแล้ว (เรียงของที่กลับมาก่อน) · `Card.rating` จาก `ratingsFor` (query เดียวต่อรายการ) แสดง ★ avg (n) บน `ProductCard` ทุกที่ (รีวิวที่ซ่อนไม่นับ) · e2e `notify.mjs` 16/0 + ค้นหา/catalog/cart ผ่านเหมือนเดิม
  - **Ceiling:** ไม่ส่งแจ้งเตือนจริง (รอ SMS/LINE OA) · หน้าแอดมินดูคำขอ Notify me ไม่มี (admin พักไว้) · ถ้าสินค้ามีแค่บาง variant ที่หมด ยังซื้อ variant ที่เหลือได้ตามเดิม (ไม่มี Notify รายตัวเลือก)
- **2026-10-31 (ฝั่งลูกค้า รอบ E: Add-on deals)** migration `0014_addon_deals` (ตาราง `addon_deal`: variant → ราคาพิเศษ, active, sort; check ราคา>0) · `addon-core.ts` + test (`dealOffs`: ลด 1 ชิ้นต่อ variant เมื่อมีไลน์อื่นที่ไม่ใช่ดีล, ดีลคู่ล้วนไม่ลด, ราคาดีล ≥ ปกติไม่ใช้; `lineTotal`, `orderRows`) · `priceLines` เติม `dealOff` จากเซิร์ฟเวอร์ → ตะกร้า/checkout/เช็กคูปอง/mini-cart ใช้ `lineTotal` ที่เดียวกัน · `order_item` แยก 2 แถว (1 ชิ้นราคาดีล "(add-on deal)" + ที่เหลือราคาปกติ) ยอดรวมตรง subtotal, สต็อก/คืนสต็อกนับตามหน่วย · ตะกร้ามีแถบ Add-on deals เลื่อนข้าง + ป้าย ADD-ON PRICE · แอดมิน `/admin/addons` (เพิ่ม/แก้ราคา/เปิดปิด/ลบ, ราคาต้องต่ำกว่าปกติ) · unit 81 · e2e `addon.mjs` 28/0 + cart/checkout/orders ผ่านเหมือนเดิม
  - **Ceiling:** หนึ่ง variant หนึ่งดีล · ลดครั้งละ 1 ชิ้น · ไม่มีช่วงเวลาเริ่ม–จบ · แต้ม/ค่าส่งฟรี/คูปองคิดจากยอดหลังหักดีล · หน้าแอดมินเป็นแบบเล็กตามที่ตกลง (ไม่มี DnD)
  - **จบแผนฝั่งลูกค้า A–E แล้ว**
- **2026-10-31 (UI ที่เหลือตาม prototype)** ช่องกรอก/textarea/กล่องตัวเลือกหน้าร้านเป็นเหลี่ยม ขอบ `neutral-400`, กล่องแจ้งสถานะ (คืน/ยกเลิก/คูปอง) เป็นเทาอ่อนแทนสีเหลือง/เขียว, ป้าย SALE ใน PDP เป็น `#b00020` + mono · แค่ class ไม่แตะ logic · e2e cancel/selfrev/notify/addon/checkout ผ่าน
  - **หมายเหตุสคริปต์ทดสอบ:** `search.mjs` และ `cart.mjs` สมมติข้อมูลชุดเดิม (6 สินค้า, ลิปบาล์มสต็อก 3) — dev DB ตอนนี้มีสินค้า "E2E Glow Serum" ค้างจากรอบก่อน จึงมีข้อที่ fail เรื่องจำนวน ไม่ใช่บั๊กของแอป
- **2026-10-31 (หลายภาษา รอบ 1: โครง + chrome)** ภาษา **EN · 繁中 · 简中 (ผู้ใช้สั่งตัดไทย)** · ภาษา = cookie `lang` (ไม่มี prefix URL), ครั้งแรกเดาจาก Accept-Language (`zh-TW/HK/bare zh→繁中`, `zh-CN/SG/Hans→简中`, อื่น ๆ รวมไทย→EN) · `src/i18n/`: `locales.ts` (+test), `server.ts` (`getT()`), `client.tsx` (`I18nProvider`/`useT`), `actions.ts` (`setLocaleAction`), `zh-Hant.json`/`zh-Hans.json` · **อังกฤษเป็นคีย์** `t("English text", {n})` · `npm run i18n` (`scripts/i18n.mjs`): สแกน `t("…")` ใน `src/app/(shop)`, เติมคำแปลจาก `prototype/i18n/zh-Hant.json`, เหลือที่ว่างให้เติมใน zh-Hant.json แล้วรันซ้ำ, สร้าง zh-Hans ด้วย OpenCC (`opencc-js` devDependency) · test: ทุกคีย์มีคำแปล (`dict.test.ts`) · แปลแล้ว: header/drawer/ตัวสลับภาษา (drawer + footer)/ค้นหา overlay/บัญชี/ประกาศ/login/footer · `<div lang>` ใน shop layout · ฟอนต์จีนใช้ฟอนต์ระบบ (PingFang/JhengHei/Noto) เพราะ next/font Noto CJK ทำ Turbopack dev พัง · unit 85 · e2e `i18n.mjs` 23/0
  - **คำแปลที่ผมเพิ่มเอง (ต้องให้เจ้าของภาษา/9Lab ตรวจ):** 9Lab 首頁, 會員 (Account), 全部{name}, 公告, 防詐騙提醒 (Anti-fraud), 購物車，{n} 件商品, 更換號碼, 關閉選單, 無法發送驗證碼, {name}，您好, 我的帳戶, 熱門搜尋, 搜尋商品, 所有商品, 驗證, 歡迎來到 9Lab, 驗證碼錯誤或已過期 ฯลฯ
  - **ถัดไป:** รอบ 2 แคตตาล็อก → 3 ตะกร้า/checkout → 4 สมาชิก/ออเดอร์ (แผนอยู่ใน plan file)
- **2026-10-31 (หลายภาษา รอบ 2: แคตตาล็อก)** แปลหน้า list/ค้นหา/ตัวกรอง/Sort, PDP (buy-box, mini cart, แกลเลอรี, Notify me, รีวิวทั้งหมด), ProductCard (เป็น client component ใช้ `useT`), บล็อกหน้าแรก (View all, slides), popup ต้อนรับ, หัวใจ · `src/i18n/dynamic.ts` = รายการข้อความที่โค้ดสร้างเองโดยไม่มี `t("…")` ติดกัน (ป้าย Sort ใน lib, ข้อความ error จาก server) — client แปลตอนแสดงด้วย `t(message)` · zh-Hant 141 คีย์ · e2e `i18n2.mjs` 19/0 + reviews 45/notify 16/selfrev 18 ผ่านเหมือนเดิม
  - **ไม่แปล (ceiling):** ชื่อ/คำอธิบายสินค้า, หัวข้อ accordion (Highlights/Details/Ingredients), หัวข้อบล็อกหน้าแรก, ข้อความป๊อปอัป/ประกาศ/เมนู/หน้า Pages — เป็นเนื้อหาจาก DB ภาษาเดียว
- **2026-10-31 (หลายภาษา รอบ 3: ตะกร้า + checkout + order complete)** แปลตะกร้า (รวมกล่องคูปอง, แถบ Add-on deals), checkout ทั้งฟอร์ม, หน้าสำเร็จคำสั่งซื้อ · ข้อความยินยอมเงื่อนไข split ด้วย placeholder `{terms}`/`{privacy}` เพื่อคงลิงก์ · ป้ายใน lib (SHIPPING/ชำระเงิน/e-invoice) และข้อความ error ของคูปอง/checkout เพิ่มใน `dynamic.ts` · zh-Hant 249 คีย์ · e2e `i18n3.mjs` 12/0 + cart/checkout/addon 28/cancel 16 ผ่านเหมือนเดิม
  - **ยังเป็นอังกฤษ (ceiling):** ข้อความ error ที่มีตัวเลขสร้างใน lib (เช่น "Spend NT$X or more…", "Prices changed… total is now …"), Purchase notice (ตั้งค่าโดยแอดมิน)
- **2026-10-31 (หลายภาษา รอบ 4: สมาชิก + ออเดอร์ — จบแผน i18n)** แปล Member (header, แท็บ, โปรไฟล์, คูปอง, รายการโปรด, ประวัติการเข้าชม, Back in stock) และ Orders (สถานะ/ขั้นตอน/ยกเลิก/ขอคืน/สถานะคืนเงิน) · ป้ายสถานะ/แท็บ/เพศ/ข้อความ error ของออเดอร์ใน `dynamic.ts` · zh-Hant 342 คีย์ (zh-Hans สร้างอัตโนมัติ) · e2e `i18n4.mjs` 16/0 (ทุกหน้าสมาชิกไม่เหลือ UI อังกฤษในทั้ง 繁中/简中) + cancel 16/selfrev 18/notify 16 ผ่านเหมือนเดิม
  - **ยังเป็นอังกฤษ (ceiling รวมของ i18n):** เนื้อหาจาก DB (ชื่อ/คำอธิบายสินค้า, accordion, หัวข้อบล็อกหน้าแรก, ป๊อปอัป/ประกาศ/เมนู/Pages, Purchase notice, ชื่อคูปอง/คำอธิบาย) · ชื่อรายการในออเดอร์ที่บันทึกไว้ ("(free gift)", "(add-on deal)") · error ที่มีตัวเลขสร้างใน lib · หลังร้านทั้งหมด · ไม่มี URL แยกภาษา · อีเมล/SMS (ยังไม่มี)
  - **ต้องให้เจ้าของภาษา/9Lab ตรวจ:** คำแปล 繁中 ที่ผมเขียนเอง (ทุกคีย์ที่ไม่มีใน `prototype/i18n/zh-Hant.json`) · เพิ่มคำแปลใหม่: แก้ `src/i18n/zh-Hant.json` แล้ว `npm run i18n`
- **2026-10-31 (แอดมิน: Notify me + เก็บกวาด)** หน้า `/admin/notify` (เมนู Catalog): การ์ดสรุป 3 ใบ (คนที่รอ / สินค้าที่มีคำขอ / กลับมามีของแต่ยังมีคนรอ) + ตารางเรียงตามคนรอมากสุด, ป้าย Sold out / Back in stock, ลิงก์ไปแก้สต็อก · นับคนเท่านั้น (ไม่แสดงตัวตน) · ไม่มี migration · ลบสินค้าทดสอบ "E2E Glow Serum" ออกจาก dev DB → e2e ค้นหากลับมาผ่านครบ (32/0) · e2e `adminnotify.mjs` 8/0 + notify 16 ผ่านเหมือนเดิม
  - **Ceiling:** ไม่มีรายชื่อ/เบอร์ผู้รอ และส่งข้อความไม่ได้ (รอผู้ให้บริการ SMS/LINE OA) · เช็กลิสต์ production: ไม่ต้องลบ "E2E Glow Serum" แล้ว
- **2026-10-31 (e2e เข้า repo)** ย้ายชุดทดสอบเบราว์เซอร์จากโฟลเดอร์ชั่วคราวเข้า `e2e/` (cart, checkout, orders, fav, catalog, search, reviews, selfrev, notify, addon, cancel, returns, adminnotify, i18n 1–4) + `e2e/run.sh [ชื่อ…]` (ล้าง rate limit/คืนสต็อกลิปบาล์มก่อนแต่ละชุด) + `e2e/README.md` · เพิ่ม `playwright` เป็น devDependency · ภาพหน้าจอไป `e2e/out/` (gitignored) · ใช้กับ dev server + dev DB เท่านั้น ไม่รวมใน `npm test` · หมายเหตุ: `orders.mjs` ล้างออเดอร์ของลูกค้า dev และตั้งสต็อกเอง — หลังรันให้คืนสต็อกชุดเดิม (1:20, 2:15, 3:0, 4:30, 5:0, 6:100, 7:12, 8:39, 9:25, 10:3)
- **กติกา commit:** ผู้ใช้สั่ง (2026-10-31) ให้ commit ทุกครั้งที่ทำงานเสร็จหนึ่งชิ้น — repo อยู่ที่ `website/` (commit แรก = baseline งานทั้งหมดก่อนหน้า)

## Return flow (คืนสินค้า) ✅
- ลูกค้ากดขอคืนที่ Track my order (เฉพาะออเดอร์ `arrived`/`picked_up`, ขอได้ครั้งเดียว, เหตุผล 5–500 ตัว) → แอดมินที่ `/admin/orders/[number]` กด Approve (เขียนวิธีส่งกลับ ลูกค้าเห็น) หรือ Decline (ต้องมีเหตุผล) → เมื่อของถึงกด **Mark parcel received** → status `returned`, `refund_status = needed` (คืนเงินมือใน NewebPay เหมือนยกเลิก), หักแต้มที่ออเดอร์นั้นให้, **สต็อกคืนเฉพาะเมื่อแอดมินเปิดสวิตช์** (สกินแคร์เปิดแล้วขายต่อไม่ได้)
- โค้ด: migration `0012_returns` (`return_status/reason/note/requested_at`), กฎใน `order-flow.ts` (`canRequestReturn/canDecideReturn/canReceiveReturn`), `requestReturn/decideReturn/receiveReturn` ใน `order-admin.ts` (ใช้ `restock`/`reversePoints` ร่วมกับ `cancelOrder`), ลูกค้า `(shop)/member/orders/{actions,return-form}`, แอดมินแท็บ Returns + การ์ด Return + ป้าย sidebar (ออเดอร์ต้องแพ็ก + คำขอคืนที่รอตอบ)
- `return_note` ลูกค้าเห็น ต่างจาก `admin_note` ที่ลูกค้าไม่เห็น
- ceiling: คืนทั้งออเดอร์ · ไม่บังคับกรอบเวลาคืน (ยังไม่มีเวลาแต่ละสถานะ แอดมินตัดสินตอนอนุมัติ) · ไม่มีอีเมล/SMS แจ้ง · ไม่ผูกขนส่งคืน · คูปองที่ใช้ไปแล้วไม่คืน · ถูกปฏิเสธแล้วขอใหม่ไม่ได้ (ให้คุยทาง LINE)
- ทดสอบ: unit 65 ข้อ · e2e 34 เช็คผ่าน console ว่าง (ปุ่มขอไม่ขึ้นที่ออเดอร์ paid และ request ปลอมถูกปฏิเสธ, เหตุผลสั้นถูกปฏิเสธ, ขอซ้ำไม่ได้, decline ไม่มีเหตุผลไม่ผ่าน, receive ก่อน approve ไม่ได้, รับของแบบไม่/คืนสต็อก, แต้มหักครั้งเดียว) · regression ออเดอร์ 43 ผ่าน
