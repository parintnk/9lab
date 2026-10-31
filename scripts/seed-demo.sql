-- DEV ONLY: fake orders / members / coupon usage so the admin dashboard has something to chart.
-- Re-runnable: everything it creates is tagged (order numbers 9LDEMO…, users demo-*) and wiped first.
-- Order totals are random and do NOT equal their item sums; never run this against production.
BEGIN;
DELETE FROM "order" WHERE number LIKE '9LDEMO%';
DELETE FROM "user" WHERE id LIKE 'demo-user-%';

INSERT INTO "user" (id, name, email, phone_number, created_at, updated_at)
SELECT 'demo-user-' || g, 'Demo ' || g, 'demo-' || g || '@example.invalid', '+88690000' || lpad(g::text, 4, '0'),
       now() - ((random() * 89)::int || ' days')::interval - ((random() * 23)::int || ' hours')::interval, now()
FROM generate_series(1, 55) g;

WITH gen AS (
  SELECT g, (random() * 89)::int AS ago, random() AS r1, random() AS r2, random() AS r3, 300 + (random() * 3200)::int AS subtotal
  FROM generate_series(1, 150) g
), o AS (
  SELECT g, ago, subtotal, r1,
    CASE WHEN r1 < 0.04 THEN 'cancelled' WHEN r1 < 0.08 THEN 'pending_payment' WHEN ago < 1 THEN 'paid' WHEN ago < 2 THEN 'preparing'
         WHEN ago < 4 THEN 'shipping' WHEN ago < 5 THEN 'arrived' ELSE 'picked_up' END AS status,
    CASE WHEN r2 < 0.7 THEN 'cvs_711' ELSE 'home' END AS ship,
    (ARRAY['CREDIT','CREDIT','LINEPAY','APPLEPAY','VACC'])[1 + (r3 * 5)::int % 5] AS pm,
    now() - (ago || ' days')::interval - ((r3 * 20)::int || ' hours')::interval AS made
  FROM gen
)
INSERT INTO "order" (number, phone, email, status, shipping, recipient_name, recipient_phone, subtotal, shipping_fee, discount, total,
                     coupon_code, payment_method, paid_at, created_at)
SELECT '9LDEMO' || lpad(g::text, 4, '0'), '+886900000000', 'demo@example.invalid', status, ship, 'Demo recipient ' || g, '+886900000000',
       subtotal, fee, disc, subtotal + fee - disc, CASE WHEN disc > 0 THEN 'WELCOME100' END, pm,
       CASE WHEN status IN ('paid','preparing','shipping','arrived','picked_up') THEN made + interval '4 minutes' END, made
FROM (
  SELECT o.*, CASE WHEN subtotal >= 1500 THEN 0 WHEN ship = 'cvs_711' THEN 60 ELSE 100 END AS fee,
         CASE WHEN subtotal >= 1000 AND r1 > 0.8 THEN 100 ELSE 0 END AS disc
  FROM o
) x;

INSERT INTO order_item (order_id, variant_id, name, price, qty)
SELECT o.id, v.id, p.name || ' · ' || v.name, v.price, 1 + (random() * 2)::int
FROM "order" o
CROSS JOIN LATERAL (SELECT * FROM variant ORDER BY random() + o.id * 0 LIMIT 1) v
JOIN product p ON p.id = v.product_id
WHERE o.number LIKE '9LDEMO%';

-- coupon wallets: most demo members claimed WELCOME100, some used it; a few took FREESHIP
INSERT INTO user_coupon (user_id, coupon_id, source, used_at)
SELECT 'demo-user-' || g, (SELECT id FROM coupon WHERE code = 'WELCOME100'), 'claimed', CASE WHEN g % 3 = 0 THEN now() - ((g % 30) || ' days')::interval END
FROM generate_series(1, 40) g;
INSERT INTO user_coupon (user_id, coupon_id, source, used_at)
SELECT 'demo-user-' || g, (SELECT id FROM coupon WHERE code = 'FREESHIP'), 'claimed', CASE WHEN g % 5 = 0 THEN now() - ((g % 20) || ' days')::interval END
FROM generate_series(1, 14) g;
COMMIT;
