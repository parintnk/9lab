CREATE TABLE "home_block" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"config" jsonb NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nav_link" (
	"id" serial PRIMARY KEY NOT NULL,
	"nav_group" text NOT NULL,
	"label" text NOT NULL,
	"href" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "page_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
-- Starting content so the shop works the moment this is applied.
INSERT INTO "nav_link" ("nav_group", "label", "href", "sort") VALUES
  ('member_menu', 'Member center',   '/member',           0),
  ('member_menu', 'My favorite',     '/member/favorites', 1),
  ('member_menu', 'My coupon',       '/member/coupons',   2),
  ('member_menu', 'Track my order',  '/member/orders',    3),
  ('footer',      'About us',        '/pages/about',            0),
  ('footer',      'Customer info',   '/pages/customer-info',    1),
  ('footer',      'Shipping & returns', '/pages/shipping-returns', 2),
  ('footer',      'FAQ',             '/pages/faq',              3),
  ('footer',      'Privacy policy',  '/pages/privacy-policy',   4);
--> statement-breakpoint
-- Drafts, switched off: placeholder text must not go live as if it were the real policy.
INSERT INTO "page" ("slug", "title", "body", "active") VALUES
  ('about',             'About us',            'This page is a draft. Replace this text with your own, then switch the page on.', false),
  ('customer-info',     'Customer info',       'This page is a draft. Replace this text with your own, then switch the page on.', false),
  ('shipping-returns',  'Shipping & returns',  'This page is a draft. Replace this text with your own, then switch the page on.', false),
  ('faq',               'FAQ',                 'This page is a draft. Replace this text with your own, then switch the page on.', false),
  ('privacy-policy',    'Privacy policy',      'This page is a draft. Replace this text with your own, then switch the page on.', false),
  ('terms-of-service',  'Terms of service',    'This page is a draft. Replace this text with your own, then switch the page on.', false);
--> statement-breakpoint
INSERT INTO "home_block" ("type", "label", "config", "sort") VALUES
  ('products',   'New arrivals',     '{"title":"New arrivals","mode":"newest","limit":4,"productIds":[],"viewAll":"/products"}', 0),
  ('categories', 'Shop by category', '{"title":"Shop by category"}', 1);
