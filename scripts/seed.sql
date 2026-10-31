-- DEV ONLY: wipes catalog (and anything referencing it: carts, orders) and loads the prototype's demo products.
-- npm run db:seed
BEGIN;
TRUNCATE category, product, variant RESTART IDENTITY CASCADE;

INSERT INTO category (slug, name, sort) VALUES
  ('cleanser','Cleanser',1), ('toner','Toner',2), ('serum','Serum',3), ('cream','Cream',4), ('mask','Mask',5), ('lip','Eye & lip',6);

-- The text below is staged in a temp table, then split into product + product_section rows (accordion on the PDP).
CREATE TEMP TABLE seed_product (slug text, name text, description text, highlights text, details text, ingredients text, category_id int) ON COMMIT DROP;
INSERT INTO seed_product (slug, name, description, highlights, details, ingredients, category_id) VALUES
  ('ceramide-barrier-repair-cream', 'Ceramide Barrier Repair Cream', 'Rich repair cream for dry, flaky skin.',
   E'5 ceramides + cholesterol to rebuild the moisture barrier\nFragrance-free, tested on sensitive skin',
   'Use morning and night after serum.', 'Aqua, Ceramide NP, Ceramide AP, Cholesterol, Squalane…', (SELECT id FROM category WHERE slug='cream')),
  ('niacinamide-10-clarifying-serum', 'Niacinamide 10% Clarifying Serum', 'Balances oil and refines pores.',
   E'10% niacinamide + 1% zinc\nLightweight, absorbs fast', 'Apply 2–3 drops after toner.', 'Aqua, Niacinamide, Zinc PCA…', (SELECT id FROM category WHERE slug='serum')),
  ('vitamin-c-brightening-serum', 'Vitamin C Brightening Serum', 'Stable vitamin C for a brighter tone.',
   '15% ascorbyl glucoside', 'Use in the morning under sunscreen.', 'Aqua, Ascorbyl Glucoside…', (SELECT id FROM category WHERE slug='serum')),
  ('centella-sheet-mask', 'Centella Sheet Mask', 'Calming mask for irritated skin.',
   'Centella asiatica extract', 'Leave on 15 minutes.', 'Aqua, Centella Asiatica Extract…', (SELECT id FROM category WHERE slug='mask')),
  ('travel-cleanser', 'Gentle Gel Cleanser', 'Low-pH daily cleanser.',
   'pH 5.5, sulfate-free', 'Massage onto damp skin, rinse.', 'Aqua, Coco-Glucoside…', (SELECT id FROM category WHERE slug='cleanser')),
  ('lip-barrier-balm', 'Lip Barrier Balm', 'Overnight lip repair.',
   'Shea butter + ceramides', 'Apply generously before bed.', 'Butyrospermum Parkii Butter…', (SELECT id FROM category WHERE slug='lip'));

INSERT INTO product (slug, name, description, category_id) SELECT slug, name, description, category_id FROM seed_product;
INSERT INTO product_section (product_id, title, body, sort)
SELECT p.id, s.title, s.body, s.sort FROM seed_product sp JOIN product p ON p.slug = sp.slug
CROSS JOIN LATERAL (VALUES (0, 'Highlights', sp.highlights), (1, 'Details', sp.details), (2, 'Ingredients', sp.ingredients)) AS s(sort, title, body)
WHERE s.body IS NOT NULL AND btrim(s.body) <> '';

INSERT INTO variant (product_id, name, price, compare_at_price, stock) VALUES
  ((SELECT id FROM product WHERE slug='ceramide-barrier-repair-cream'), '30 ml', 980, NULL, 20),
  ((SELECT id FROM product WHERE slug='ceramide-barrier-repair-cream'), '50 ml', 1280, 1480, 15),
  ((SELECT id FROM product WHERE slug='ceramide-barrier-repair-cream'), 'Duo set 2×50 ml', 2380, NULL, 0),
  ((SELECT id FROM product WHERE slug='niacinamide-10-clarifying-serum'), '30 ml', 890, 1050, 30),
  ((SELECT id FROM product WHERE slug='vitamin-c-brightening-serum'), '30 ml', 1180, NULL, 0),
  ((SELECT id FROM product WHERE slug='centella-sheet-mask'), '1 pc', 90, NULL, 100),
  ((SELECT id FROM product WHERE slug='centella-sheet-mask'), 'Box of 10', 790, 900, 12),
  ((SELECT id FROM product WHERE slug='travel-cleanser'), '30 ml', 180, NULL, 40),
  ((SELECT id FROM product WHERE slug='travel-cleanser'), '150 ml', 620, NULL, 25),
  ((SELECT id FROM product WHERE slug='lip-barrier-balm'), '10 g', 320, NULL, 3);

-- Sample coupons (dev). TRUNCATE ... variant CASCADE above also empties coupon + user_coupon.
INSERT INTO coupon (code, title, kind, value, max_discount, min_spend, shipping_only, gift_variant_id, claimable, ends_at) VALUES
  ('WELCOME100', 'Welcome gift',          'amount',   100, NULL, 1000, NULL,       NULL, true,  now() + interval '60 days'),
  ('FREESHIP',   'October free shipping', 'shipping', 0,   NULL, 0,    'cvs_711',  NULL, true,  now() + interval '30 days'),
  ('BDAY15',     'Birthday month',        'percent',  15,  300,  0,    NULL,       NULL, false, now() + interval '30 days'),
  ('GIFTMASK',   'Free sheet mask',       'gift',     0,   NULL, 500,  NULL,
     (SELECT v.id FROM variant v JOIN product p ON p.id = v.product_id WHERE p.slug='centella-sheet-mask' AND v.name='1 pc'), true, now() + interval '30 days');
COMMIT;
