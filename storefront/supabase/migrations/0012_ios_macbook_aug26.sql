-- iOS & MacBook price lists, August 2026.
--
-- Source: "iOS PRICE LIST 08.26.pdf" and "MacBook PRICE LIST 08.26.pdf"
-- (E-MARK, Aug 2026).
--
-- Prices are entered exactly as printed on the sheets. Both sheets are headed
-- "Prices are VAT Exclusive"; the platform loads the figures as-is (see the
-- note in 0008 and src/lib/pricing.ts).
--
-- No trade prices are written — same reasoning as 0008.


-- ============================================================
-- 1. Price updates for existing variants
-- ============================================================

insert into public.price_list_item (price_list, variant, price_kwacha) values
  ('retail', 'IP15-128',     13999),   -- was 15999
  ('retail', 'IP16-128',     15999),   -- was 16475
  ('retail', 'IP16P-128',    18999),   -- was 19999
  ('retail', 'IP17-256',     21499),   -- was 20499
  ('retail', 'CBL-USBC-LTG', 650)      -- was 349
on conflict (price_list, variant) do update set price_kwacha = excluded.price_kwacha;


-- ============================================================
-- 2. Spec update: MacBook Air M2 now ships with 16GB
-- ============================================================

update public.product set
  specs = '[["Chip","Apple M2"],["Memory","16GB unified"],["Storage","256GB SSD"],["Display","13.6\" Liquid Retina"],["Battery","Up to 18 hours"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb
where slug = 'macbook-air-m2';

update public.product set
  specs = '[["Chip","Apple silicon"],["Memory","8GB unified"],["Storage","256GB / 512GB SSD"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb
where slug = 'macbook-neo';


-- ============================================================
-- 3. New variants for existing products
-- ============================================================

insert into public.product_variant (sku, product, label, attributes, position) values
  ('IP14-512',    'iphone-14',      '512GB', '{"storage":"512GB"}'::jsonb,  1),
  ('IP16-256',    'iphone-16',      '256GB', '{"storage":"256GB"}'::jsonb,  1),
  ('IP16P-256',   'iphone-16-plus', '256GB', '{"storage":"256GB"}'::jsonb,  1),
  ('IP17-512',    'iphone-17',      '512GB', '{"storage":"512GB"}'::jsonb,  1),
  ('MB-NEO-512',  'macbook-neo',    '512GB', '{"storage":"512GB"}'::jsonb,  1)
on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;

insert into public.price_list_item (price_list, variant, price_kwacha) values
  ('retail', 'IP14-512',   14499),
  ('retail', 'IP16-256',   17499),
  ('retail', 'IP16P-256',  19499),
  ('retail', 'IP17-512',   25499),
  ('retail', 'MB-NEO-512', 21999)
on conflict (price_list, variant) do update set price_kwacha = excluded.price_kwacha;

insert into public.inventory (variant, location, qty_available) values
  ('IP14-512',   'main', 12),
  ('IP16-256',   'main', 12),
  ('IP16P-256',  'main', 12),
  ('IP17-512',   'main', 12),
  ('MB-NEO-512', 'main', 12)
on conflict (variant, location) do nothing;


-- ============================================================
-- 4. New products — Phones
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('iphone-16-pro-max', 'apple', 'phones', 'iPhone 16 Pro Max', 'The biggest, most capable 16.',
   'The largest iPhone 16 — 256GB, titanium frame and the most advanced camera system Apple has shipped on a 16-series. Genuine unit with full Zambian warranty.',
   '/products/iphone-16-pro-max.jpg', '[["Display","6.9\" Super Retina XDR"],["Storage","256GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 300),

  ('iphone-17-air', 'apple', 'phones', 'iPhone 17 Air', 'The thinnest iPhone yet.',
   'Apple''s thinnest phone — all-screen, impossibly light, and still everything an iPhone should be. Genuine unit with full Zambian warranty.',
   '/products/iphone-17-air.jpg', '[["Storage","256GB / 512GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 301),

  ('iphone-17-pro', 'apple', 'phones', 'iPhone 17 Pro', 'Pro cameras, Pro chip.',
   'The Pro iPhone — pro-grade camera system, fastest chip and the titanium build that earns the name. Genuine unit with full Zambian warranty.',
   '/products/iphone-17-pro.jpg', '[["Storage","256GB / 512GB / 1TB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 302),

  ('iphone-17-pro-max', 'apple', 'phones', 'iPhone 17 Pro Max', 'Everything, at its biggest.',
   'The most capable iPhone ever made — largest display, most storage, best camera and longest battery life. Genuine unit with full Zambian warranty.',
   '/products/iphone-17-pro-max.jpg', '[["Storage","256GB / 512GB / 1TB / 2TB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 303)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;


-- Variants — Phones

insert into public.product_variant (sku, product, label, attributes, position) values
  -- iPhone 16 Pro Max
  ('IP16PM-256', 'iphone-16-pro-max', '256GB', '{"storage":"256GB"}'::jsonb, 0),

  -- iPhone 17 Air
  ('IP17A-256', 'iphone-17-air', '256GB', '{"storage":"256GB"}'::jsonb, 0),
  ('IP17A-512', 'iphone-17-air', '512GB', '{"storage":"512GB"}'::jsonb, 1),

  -- iPhone 17 Pro
  ('IP17P-256',      'iphone-17-pro', '256GB',        '{"storage":"256GB"}'::jsonb, 0),
  ('IP17P-ESIM-256', 'iphone-17-pro', '256GB (eSIM)', '{"storage":"256GB","sim":"eSIM"}'::jsonb, 1),
  ('IP17P-512',      'iphone-17-pro', '512GB',        '{"storage":"512GB"}'::jsonb, 2),
  ('IP17P-1TB',      'iphone-17-pro', '1TB',          '{"storage":"1TB"}'::jsonb, 3),

  -- iPhone 17 Pro Max
  ('IP17PM-256',      'iphone-17-pro-max', '256GB',        '{"storage":"256GB"}'::jsonb, 0),
  ('IP17PM-ESIM-256', 'iphone-17-pro-max', '256GB (eSIM)', '{"storage":"256GB","sim":"eSIM"}'::jsonb, 1),
  ('IP17PM-512',      'iphone-17-pro-max', '512GB',        '{"storage":"512GB"}'::jsonb, 2),
  ('IP17PM-ESIM-512', 'iphone-17-pro-max', '512GB (eSIM)', '{"storage":"512GB","sim":"eSIM"}'::jsonb, 3),
  ('IP17PM-1TB',      'iphone-17-pro-max', '1TB',          '{"storage":"1TB"}'::jsonb, 4),
  ('IP17PM-2TB',      'iphone-17-pro-max', '2TB',          '{"storage":"2TB"}'::jsonb, 5)

on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 5. New products — Wearables
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('apple-watch-se-3', 'apple', 'fitness', 'Apple Watch SE 3', 'The essential Apple Watch.',
   'Everything you need from a smartwatch, at the price that makes it the one to deploy. Genuine unit with full Zambian warranty.',
   '/products/apple-watch-se-3.jpg', '[["Sizes","40mm / 44mm"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 310),

  ('apple-watch-series-11', 'apple', 'fitness', 'Apple Watch Series 11', 'The complete Apple Watch.',
   'The mainline Apple Watch — health sensors, always-on display and the performance that sets the standard. Genuine unit with full Zambian warranty.',
   '/products/apple-watch-series-11.jpg', '[["Sizes","42mm / 46mm"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 311),

  ('apple-watch-ultra-3', 'apple', 'fitness', 'Apple Watch Ultra 3', 'Titanium. The toughest Watch.',
   'Built for the outdoors and the long day — titanium case, brightest display and the battery to outlast everything. Genuine unit with full Zambian warranty.',
   '/products/apple-watch-ultra-3.jpg', '[["Case","49mm titanium"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 312)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;

insert into public.product_variant (sku, product, label, attributes, position) values
  ('AWSE3-40', 'apple-watch-se-3',      '40mm', '{"size":"40mm"}'::jsonb, 0),
  ('AWSE3-44', 'apple-watch-se-3',      '44mm', '{"size":"44mm"}'::jsonb, 1),
  ('AWS11-42', 'apple-watch-series-11', '42mm', '{"size":"42mm"}'::jsonb, 0),
  ('AWS11-46', 'apple-watch-series-11', '46mm', '{"size":"46mm"}'::jsonb, 1),
  ('AWU3-49',  'apple-watch-ultra-3',   '49mm', '{"size":"49mm"}'::jsonb, 0)
on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 6. New products — Audio (AirPods)
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('airpods-4', 'apple', 'audio', 'AirPods 4', 'Open-ear, all day.',
   'The new AirPods — open-ear comfort, personalised spatial audio and the H2 chip. Genuine unit with full Zambian warranty.',
   '/products/airpods-4.jpg', '[["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 320),

  ('airpods-pro-3', 'apple', 'audio', 'AirPods Pro 3', 'Pro sound, pro silence.',
   'Active noise cancellation, adaptive audio and the best sound Apple puts in an earbud. Genuine unit with full Zambian warranty.',
   '/products/airpods-pro-3.jpg', '[["Specification","Active Noise Cancellation"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 321),

  ('airpods-max', 'apple', 'audio', 'AirPods Max', 'Over-ear, over everything.',
   'Apple''s over-ear headphones — high-fidelity audio, active noise cancellation and a machined aluminium build. Genuine unit with full Zambian warranty.',
   '/products/airpods-max-2.jpg', '[["Specification","Over-ear, Active Noise Cancellation"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 322),

  ('airpods-max-2', 'apple', 'audio', 'AirPods Max 2', 'The next generation of over-ear.',
   'The second generation — USB-C, improved noise cancellation and adaptive audio. Genuine unit with full Zambian warranty.',
   '/products/airpods-max-2.jpg', '[["Specification","Over-ear, Adaptive Audio, USB-C"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 323)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;

insert into public.product_variant (sku, product, label, attributes, position) values
  ('AP4',      'airpods-4',     'AirPods 4',      '{}'::jsonb, 0),
  ('AP4-ANC',  'airpods-4',     'AirPods 4 ANC',  '{"anc":"true"}'::jsonb, 1),
  ('APP3',     'airpods-pro-3', 'AirPods Pro 3',  '{}'::jsonb, 0),
  ('APMAX',    'airpods-max',   'AirPods Max',    '{}'::jsonb, 0),
  ('APMAX2',   'airpods-max-2', 'AirPods Max 2',  '{}'::jsonb, 0)
on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 7. New products — Accessories (Apple cables, adapters, pencils, etc.)
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('apple-earpods-lightning', 'apple', 'audio', 'Apple EarPods (Lightning)', 'Wired, reliable.',
   'Apple''s wired earphones with Lightning connector. Genuine unit with full Zambian warranty.',
   '', '[["Connector","Lightning"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 330),

  ('apple-earpods-usbc', 'apple', 'audio', 'Apple EarPods (USB-C)', 'Wired, USB-C.',
   'Apple''s wired earphones with USB-C connector. Genuine unit with full Zambian warranty.',
   '', '[["Connector","USB-C"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 331),

  ('apple-adapter-20w', 'apple', 'accessories', 'Apple USB-C Power Adapter', 'The small one.',
   'Apple''s compact USB-C power adapter for iPhone and AirPods. Genuine unit with full Zambian warranty.',
   '', '[["Specification","USB-C Power Adapter"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 332),

  ('apple-usbc-to-usbc-cable', 'apple', 'accessories', 'Apple USB-C to USB-C Cable', 'The universal cable.',
   'Charge and sync cable for USB-C devices. Genuine unit with full Zambian warranty.',
   '', '[["Connector","USB-C to USB-C"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 333),

  ('apple-watch-cable', 'apple', 'accessories', 'Apple Watch Charging Cable', 'Keeps the Watch running.',
   'Magnetic charging cable for Apple Watch. Genuine unit with full Zambian warranty.',
   '', '[["Specification","Magnetic charger"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 334),

  ('apple-pencil-1st-gen', 'apple', 'accessories', 'Apple Pencil (1st Generation)', 'The original Apple Pencil.',
   'Pixel-perfect precision for drawing, writing and annotating on compatible iPads. Genuine unit with full Zambian warranty.',
   '', '[["Compatibility","iPad (6th-10th gen), iPad Air 3, iPad mini 5, iPad Pro 9.7-12.9 (1st-2nd gen)"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 335),

  ('apple-pencil-usbc', 'apple', 'accessories', 'Apple Pencil (USB-C)', 'Pencil, USB-C.',
   'Apple Pencil with USB-C charging — hover, tilt and pixel-perfect precision. Genuine unit with full Zambian warranty.',
   '', '[["Connector","USB-C"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 336),

  ('apple-pencil-pro', 'apple', 'accessories', 'Apple Pencil Pro', 'The most advanced Pencil.',
   'Squeeze, roll and barrel-rotate — the Pencil that knows what you want to do next. Genuine unit with full Zambian warranty.',
   '', '[["Features","Squeeze, barrel roll, haptic feedback, Find My"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 337),

  ('magic-mouse', 'apple', 'accessories', 'Magic Mouse', 'Multi-touch on the desktop.',
   'Apple''s wireless mouse with a smooth multi-touch surface. Genuine unit with full Zambian warranty.',
   '', '[["Specification","Wireless, Multi-touch"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 338),

  ('magic-keyboard-11', 'apple', 'accessories', 'Magic Keyboard 11"', 'Keys for the iPad.',
   'Full keyboard and trackpad for iPad Pro and iPad Air 11-inch. Genuine unit with full Zambian warranty.',
   '', '[["Compatibility","iPad Pro / iPad Air 11\""],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 339),

  ('magic-keyboard-12-9', 'apple', 'accessories', 'Magic Keyboard 12.9"', 'Keys for the big iPad.',
   'Full keyboard and trackpad for iPad Pro 12.9-inch. Genuine unit with full Zambian warranty.',
   '', '[["Compatibility","iPad Pro 12.9\""],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 340),

  ('airtags', 'apple', 'accessories', 'AirTags (4 Pack)', 'Find your everything.',
   'Four AirTags — attach one to the keys, one to the bag, and still have two left. Genuine unit with full Zambian warranty.',
   '', '[["Specification","4 Pack, Precision Finding"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 341)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;

insert into public.product_variant (sku, product, label, attributes, position) values
  ('EARPODS-LTG',    'apple-earpods-lightning',  'Lightning', '{}'::jsonb, 0),
  ('EARPODS-USBC',   'apple-earpods-usbc',       'USB-C',     '{}'::jsonb, 0),
  ('APL-20W',        'apple-adapter-20w',        'USB-C Power Adapter', '{}'::jsonb, 0),
  ('CBL-USBC-USBC',  'apple-usbc-to-usbc-cable', 'USB-C to USB-C', '{}'::jsonb, 0),
  ('CBL-AW',         'apple-watch-cable',        'Apple Watch Cable', '{}'::jsonb, 0),
  ('APENCIL-1',      'apple-pencil-1st-gen',     '1st Generation', '{}'::jsonb, 0),
  ('APENCIL-USBC',   'apple-pencil-usbc',        'USB-C', '{}'::jsonb, 0),
  ('APENCIL-PRO',    'apple-pencil-pro',         'Apple Pencil Pro', '{}'::jsonb, 0),
  ('MMOUSE',         'magic-mouse',              'Magic Mouse', '{}'::jsonb, 0),
  ('MKBD-11',        'magic-keyboard-11',        '11"', '{}'::jsonb, 0),
  ('MKBD-129',       'magic-keyboard-12-9',      '12.9"', '{}'::jsonb, 0),
  ('ATAGS-4PK',      'airtags',                  '4 Pack', '{}'::jsonb, 0)
on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 8. New products — Tablets (iPads)
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('ipad-air-8-m4', 'apple', 'tablets', 'iPad Air 8 M4', 'Air, with M4 power.',
   'The M4 chip in the thinnest Air yet — the iPad for creative work, school and business. Genuine unit with full Zambian warranty.',
   '/products/ipad-air-m4.jpg', '[["Chip","Apple M4"],["Display","11\""],["Storage","128GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 350),

  ('ipad-air-8-m4-13', 'apple', 'tablets', 'iPad Air 8 M4 13"', 'The big Air.',
   'M4 performance on a 13-inch canvas — the large iPad Air for the people who want space. Genuine unit with full Zambian warranty.',
   '/products/ipad-air-m4.jpg', '[["Chip","Apple M4"],["Display","13\""],["Storage","128GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 351),

  ('ipad-10th-gen', 'apple', 'tablets', 'iPad (10th Generation)', 'The iPad for everyone.',
   'The colourful, all-screen iPad — the starting point for anything. Genuine unit with full Zambian warranty.',
   '/products/ipad-air-m4.jpg', '[["Display","10.9\""],["Storage","64GB"],["Connectivity","5G"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 352),

  ('ipad-11th-gen', 'apple', 'tablets', 'iPad (11th Generation)', 'The new everyday iPad.',
   'The latest iPad — faster chip, USB-C and the screen that makes everything look good. Genuine unit with full Zambian warranty.',
   '/products/ipad-air-m4.jpg', '[["Storage","128GB / 256GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 353),

  ('ipad-mini-7', 'apple', 'tablets', 'iPad Mini 7', 'Small iPad, full power.',
   'Everything an iPad does, in the size that slips into a jacket pocket. Genuine unit with full Zambian warranty.',
   '/products/ipad-mini-7.jpg', '[["Display","8.3\""],["Storage","256GB"],["Connectivity","Wi-Fi"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 354),

  ('ipad-pro-m5-11', 'apple', 'tablets', 'iPad Pro M5 11"', 'The pro tablet, M5.',
   'M5 chip, Ultra Retina XDR display and Thunderbolt — the iPad that replaces a laptop. Genuine unit with full Zambian warranty.',
   '/products/ipad-pro-m5.jpg', '[["Chip","Apple M5"],["Display","11\" Ultra Retina XDR"],["Storage","256GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 355),

  ('ipad-pro-m5-13', 'apple', 'tablets', 'iPad Pro M5 13"', 'The biggest Pro, M5.',
   'The largest iPad Pro — M5 chip, 13-inch Ultra Retina XDR and the screen real estate to replace a desktop. Genuine unit with full Zambian warranty.',
   '/products/ipad-pro-m5.jpg', '[["Chip","Apple M5"],["Display","13\" Ultra Retina XDR"],["Storage","256GB / 512GB"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 356)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;

insert into public.product_variant (sku, product, label, attributes, position) values
  -- iPad Air 8 M4 11"
  ('IPAIR8-WIFI-128',    'ipad-air-8-m4',    'Wi-Fi 128GB', '{"storage":"128GB","connectivity":"Wi-Fi"}'::jsonb, 0),
  ('IPAIR8-5G-128',      'ipad-air-8-m4',    '5G 128GB',    '{"storage":"128GB","connectivity":"5G"}'::jsonb, 1),

  -- iPad Air 8 M4 13"
  ('IPAIR8-13-WIFI-128', 'ipad-air-8-m4-13', 'Wi-Fi 128GB', '{"storage":"128GB","connectivity":"Wi-Fi"}'::jsonb, 0),
  ('IPAIR8-13-5G-128',   'ipad-air-8-m4-13', '5G 128GB',    '{"storage":"128GB","connectivity":"5G"}'::jsonb, 1),

  -- iPad 10th Gen
  ('IPAD10-5G-64',       'ipad-10th-gen',    '5G 64GB',     '{"storage":"64GB","connectivity":"5G"}'::jsonb, 0),

  -- iPad 11th Gen
  ('IPAD11-WIFI-128',    'ipad-11th-gen',    'Wi-Fi 128GB', '{"storage":"128GB","connectivity":"Wi-Fi"}'::jsonb, 0),
  ('IPAD11-WIFI-256',    'ipad-11th-gen',    'Wi-Fi 256GB', '{"storage":"256GB","connectivity":"Wi-Fi"}'::jsonb, 1),
  ('IPAD11-5G-128',      'ipad-11th-gen',    '5G 128GB',    '{"storage":"128GB","connectivity":"5G"}'::jsonb, 2),

  -- iPad Mini 7
  ('IPMINI7-WIFI-256',   'ipad-mini-7',      'Wi-Fi 256GB', '{"storage":"256GB","connectivity":"Wi-Fi"}'::jsonb, 0),

  -- iPad Pro M5 11"
  ('IPPROM5-11-WIFI-256','ipad-pro-m5-11',   'Wi-Fi 256GB', '{"storage":"256GB","connectivity":"Wi-Fi"}'::jsonb, 0),
  ('IPPROM5-11-5G-256',  'ipad-pro-m5-11',   '5G 256GB',    '{"storage":"256GB","connectivity":"5G"}'::jsonb, 1),

  -- iPad Pro M5 13"
  ('IPPROM5-13-WIFI-256','ipad-pro-m5-13',   'Wi-Fi 256GB', '{"storage":"256GB","connectivity":"Wi-Fi"}'::jsonb, 0),
  ('IPPROM5-13-5G-256',  'ipad-pro-m5-13',   '5G 256GB',    '{"storage":"256GB","connectivity":"5G"}'::jsonb, 1),
  ('IPPROM5-13-5G-512',  'ipad-pro-m5-13',   '5G 512GB',    '{"storage":"512GB","connectivity":"5G"}'::jsonb, 2)

on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 9. New products — Computers (MacBooks, Mac Mini, iMac)
-- ============================================================

insert into public.product (slug, brand, category, name, tagline, description, image, specs, status, position) values
  ('macbook-air-m4', 'apple', 'computers', 'MacBook Air M4', 'M4 in the Air.',
   'The M4 chip in the MacBook Air — faster, more capable and still fanless all day. Genuine unit with full Zambian warranty.',
   '/products/macbook-air-m4.png', '[["Chip","Apple M4"],["Memory","16GB unified"],["Storage","512GB SSD"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 360),

  ('macbook-air-m4-15', 'apple', 'computers', 'MacBook Air M4 15"', 'M4, bigger screen.',
   'The 15-inch Air with the M4 chip — the large-screen laptop that still weighs nothing. Genuine unit with full Zambian warranty.',
   '/products/macbook-air-m4.png', '[["Chip","Apple M4"],["Memory","16GB unified"],["Storage","256GB SSD"],["Display","15.3\" Liquid Retina"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 361),

  ('macbook-air-m5', 'apple', 'computers', 'MacBook Air M5', 'The newest Air.',
   'Apple''s latest chip in the laptop everyone reaches for — fanless, all-day battery and the performance that replaced the Pro for most people. Genuine unit with full Zambian warranty.',
   '/products/macbook-air-m5.png', '[["Chip","Apple M5"],["Memory","16GB unified"],["Storage","512GB / 1TB SSD"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 362),

  ('macbook-air-m5-15', 'apple', 'computers', 'MacBook Air M5 15"', 'The big Air, M5.',
   'The 15-inch Air with the M5 chip — the largest MacBook Air, now with the latest silicon. Genuine unit with full Zambian warranty.',
   '/products/macbook-air-m5.png', '[["Chip","Apple M5"],["Memory","16GB / 24GB unified"],["Storage","512GB / 1TB SSD"],["Display","15.3\" Liquid Retina"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 363),

  ('macbook-pro-m5', 'apple', 'computers', 'MacBook Pro M5', 'Pro performance, M5.',
   'The MacBook Pro with M5 — the machine for developers, creatives and anyone who needs sustained performance. Genuine unit with full Zambian warranty.',
   '/products/macbook-pro-m5.jpg', '[["Chip","Apple M5"],["Memory","16GB / 24GB unified"],["Storage","512GB / 1TB SSD"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 364),

  ('macbook-pro-m5-pro', 'apple', 'computers', 'MacBook Pro M5 Pro', 'Pro chip, Pro machine.',
   'The MacBook Pro with the M5 Pro chip — more cores, more bandwidth, more of everything. The machine for professional workloads. Genuine unit with full Zambian warranty.',
   '/products/macbook-pro-m5.jpg', '[["Chip","Apple M5 Pro"],["Memory","24GB unified"],["Storage","1TB / 2TB SSD"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 365),

  ('mac-mini', 'apple', 'computers', 'Mac Mini', 'Small box, full Mac.',
   'The most affordable Mac desktop — compact, powerful, and ready for any display. Genuine unit with full Zambian warranty.',
   '/products/mac-mini.jpg', '[["Specification","Desktop Mac"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 366),

  ('imac-24-m1', 'apple', 'computers', 'iMac 24" M1', 'The all-in-one.',
   'Apple''s colourful all-in-one desktop — M1 chip, 4.5K Retina display and everything in one piece. Genuine unit with full Zambian warranty.',
   '/products/imac-m4.jpg', '[["Chip","Apple M1"],["Memory","8GB unified"],["Storage","256GB SSD"],["Display","24\" 4.5K Retina"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 367),

  ('imac-24-m4', 'apple', 'computers', 'iMac 24" M4', 'The all-in-one, M4.',
   'The latest iMac — M4 chip, 4.5K Retina display, thinner than ever. Genuine unit with full Zambian warranty.',
   '/products/imac-m4.jpg', '[["Chip","Apple M4"],["Memory","16GB unified"],["Storage","256GB SSD"],["Display","24\" 4.5K Retina"],["Warranty","12 months, E-MARK Zambia"]]'::jsonb, 'active', 368)

on conflict (slug) do update set
  brand = excluded.brand, category = excluded.category, name = excluded.name,
  tagline = excluded.tagline, description = excluded.description,
  specs = excluded.specs, position = excluded.position;

insert into public.product_variant (sku, product, label, attributes, position) values
  -- MacBook Air M4
  ('MBA-M4-512',       'macbook-air-m4',     '16GB / 512GB', '{"memory":"16GB","storage":"512GB"}'::jsonb, 0),

  -- MacBook Air M4 15"
  ('MBA-M4-15-256',    'macbook-air-m4-15',  '16GB / 256GB', '{"memory":"16GB","storage":"256GB"}'::jsonb, 0),

  -- MacBook Air M5
  ('MBA-M5-512',       'macbook-air-m5',     '16GB / 512GB', '{"memory":"16GB","storage":"512GB"}'::jsonb, 0),
  ('MBA-M5-1TB',       'macbook-air-m5',     '16GB / 1TB',   '{"memory":"16GB","storage":"1TB"}'::jsonb, 1),

  -- MacBook Air M5 15"
  ('MBA-M5-15-512',    'macbook-air-m5-15',  '16GB / 512GB', '{"memory":"16GB","storage":"512GB"}'::jsonb, 0),
  ('MBA-M5-15-1TB',    'macbook-air-m5-15',  '16GB / 1TB',   '{"memory":"16GB","storage":"1TB"}'::jsonb, 1),
  ('MBA-M5-15-24-1TB', 'macbook-air-m5-15',  '24GB / 1TB',   '{"memory":"24GB","storage":"1TB"}'::jsonb, 2),

  -- MacBook Pro M5
  ('MBP-M5-16-512',    'macbook-pro-m5',     '16GB / 512GB', '{"memory":"16GB","storage":"512GB"}'::jsonb, 0),
  ('MBP-M5-16-1TB',    'macbook-pro-m5',     '16GB / 1TB',   '{"memory":"16GB","storage":"1TB"}'::jsonb, 1),
  ('MBP-M5-24-1TB',    'macbook-pro-m5',     '24GB / 1TB',   '{"memory":"24GB","storage":"1TB"}'::jsonb, 2),

  -- MacBook Pro M5 Pro Chip
  ('MBP-M5P-24-1TB',   'macbook-pro-m5-pro', '24GB / 1TB',   '{"memory":"24GB","storage":"1TB"}'::jsonb, 0),
  ('MBP-M5P-24-2TB',   'macbook-pro-m5-pro', '24GB / 2TB',   '{"memory":"24GB","storage":"2TB"}'::jsonb, 1),

  -- Mac Mini
  ('MACMINI',          'mac-mini',           'Mac Mini',      '{}'::jsonb, 0),

  -- iMac 24" M1
  ('IMAC-M1-256',      'imac-24-m1',         '8GB / 256GB',  '{"memory":"8GB","storage":"256GB"}'::jsonb, 0),

  -- iMac 24" M4
  ('IMAC-M4-256',      'imac-24-m4',         '16GB / 256GB', '{"memory":"16GB","storage":"256GB"}'::jsonb, 0)

on conflict (sku) do update set
  product = excluded.product, label = excluded.label,
  attributes = excluded.attributes, position = excluded.position;


-- ============================================================
-- 10. Retail prices — all new variants
-- ============================================================

insert into public.price_list_item (price_list, variant, price_kwacha) values
  -- Phones
  ('retail', 'IP16PM-256',      25999),
  ('retail', 'IP17A-256',       20499),
  ('retail', 'IP17A-512',       24999),
  ('retail', 'IP17P-256',       27499),
  ('retail', 'IP17P-ESIM-256',  24999),
  ('retail', 'IP17P-512',       32999),
  ('retail', 'IP17P-1TB',       38499),
  ('retail', 'IP17PM-256',      30499),
  ('retail', 'IP17PM-ESIM-256', 25999),
  ('retail', 'IP17PM-512',      35499),
  ('retail', 'IP17PM-ESIM-512', 32999),
  ('retail', 'IP17PM-1TB',      39999),
  ('retail', 'IP17PM-2TB',      48999),

  -- Wearables
  ('retail', 'AWSE3-40',   6499),
  ('retail', 'AWSE3-44',   7499),
  ('retail', 'AWS11-42',   8999),
  ('retail', 'AWS11-46',   9999),
  ('retail', 'AWU3-49',    18999),

  -- Audio (AirPods)
  ('retail', 'AP4',         3999),
  ('retail', 'AP4-ANC',     4999),
  ('retail', 'APP3',        5999),
  ('retail', 'APMAX',       12499),
  ('retail', 'APMAX2',      13999),

  -- Audio (EarPods)
  ('retail', 'EARPODS-LTG',  650),
  ('retail', 'EARPODS-USBC', 650),

  -- Accessories
  ('retail', 'APL-20W',       699),
  ('retail', 'CBL-USBC-USBC', 650),
  ('retail', 'CBL-AW',        999),
  ('retail', 'APENCIL-1',     2499),
  ('retail', 'APENCIL-USBC',  2999),
  ('retail', 'APENCIL-PRO',   3999),
  ('retail', 'MMOUSE',        3450),
  ('retail', 'MKBD-11',       8499),
  ('retail', 'MKBD-129',      10999),
  ('retail', 'ATAGS-4PK',     2499),

  -- Tablets
  ('retail', 'IPAIR8-WIFI-128',     18499),
  ('retail', 'IPAIR8-5G-128',       21999),
  ('retail', 'IPAIR8-13-WIFI-128',  21999),
  ('retail', 'IPAIR8-13-5G-128',    22499),
  ('retail', 'IPAD10-5G-64',        9499),
  ('retail', 'IPAD11-WIFI-128',     10999),
  ('retail', 'IPAD11-WIFI-256',     13499),
  ('retail', 'IPAD11-5G-128',       12999),
  ('retail', 'IPMINI7-WIFI-256',    17999),
  ('retail', 'IPPROM5-11-WIFI-256', 29999),
  ('retail', 'IPPROM5-11-5G-256',   30999),
  ('retail', 'IPPROM5-13-WIFI-256', 32999),
  ('retail', 'IPPROM5-13-5G-256',   33499),
  ('retail', 'IPPROM5-13-5G-512',   37999),

  -- Computers
  ('retail', 'MBA-M4-512',       27999),
  ('retail', 'MBA-M4-15-256',    29999),
  ('retail', 'MBA-M5-512',       31999),
  ('retail', 'MBA-M5-1TB',       38999),
  ('retail', 'MBA-M5-15-512',    38999),
  ('retail', 'MBA-M5-15-1TB',    45499),
  ('retail', 'MBA-M5-15-24-1TB', 54999),
  ('retail', 'MBP-M5-16-512',    43999),
  ('retail', 'MBP-M5-16-1TB',    51999),
  ('retail', 'MBP-M5-24-1TB',    56999),
  ('retail', 'MBP-M5P-24-1TB',   66499),
  ('retail', 'MBP-M5P-24-2TB',   70999),
  ('retail', 'MACMINI',          23999),
  ('retail', 'IMAC-M1-256',      32999),
  ('retail', 'IMAC-M4-256',      42999)

on conflict (price_list, variant) do update set price_kwacha = excluded.price_kwacha;


-- ============================================================
-- 11. Inventory — placeholder stock for all new variants
-- ============================================================

insert into public.inventory (variant, location, qty_available) values
  -- Phones
  ('IP16PM-256',      'main', 12),
  ('IP17A-256',       'main', 12),
  ('IP17A-512',       'main', 12),
  ('IP17P-256',       'main', 12),
  ('IP17P-ESIM-256',  'main', 12),
  ('IP17P-512',       'main', 12),
  ('IP17P-1TB',       'main', 12),
  ('IP17PM-256',      'main', 12),
  ('IP17PM-ESIM-256', 'main', 12),
  ('IP17PM-512',      'main', 12),
  ('IP17PM-ESIM-512', 'main', 12),
  ('IP17PM-1TB',      'main', 12),
  ('IP17PM-2TB',      'main', 12),

  -- Wearables
  ('AWSE3-40',   'main', 12),
  ('AWSE3-44',   'main', 12),
  ('AWS11-42',   'main', 12),
  ('AWS11-46',   'main', 12),
  ('AWU3-49',    'main', 12),

  -- Audio
  ('AP4',          'main', 12),
  ('AP4-ANC',      'main', 12),
  ('APP3',         'main', 12),
  ('APMAX',        'main', 12),
  ('APMAX2',       'main', 12),
  ('EARPODS-LTG',  'main', 12),
  ('EARPODS-USBC', 'main', 12),

  -- Accessories
  ('APL-20W',       'main', 12),
  ('CBL-USBC-USBC', 'main', 12),
  ('CBL-AW',        'main', 12),
  ('APENCIL-1',     'main', 12),
  ('APENCIL-USBC',  'main', 12),
  ('APENCIL-PRO',   'main', 12),
  ('MMOUSE',        'main', 12),
  ('MKBD-11',       'main', 12),
  ('MKBD-129',      'main', 12),
  ('ATAGS-4PK',     'main', 12),

  -- Tablets
  ('IPAIR8-WIFI-128',     'main', 12),
  ('IPAIR8-5G-128',       'main', 12),
  ('IPAIR8-13-WIFI-128',  'main', 12),
  ('IPAIR8-13-5G-128',    'main', 12),
  ('IPAD10-5G-64',        'main', 12),
  ('IPAD11-WIFI-128',     'main', 12),
  ('IPAD11-WIFI-256',     'main', 12),
  ('IPAD11-5G-128',       'main', 12),
  ('IPMINI7-WIFI-256',    'main', 12),
  ('IPPROM5-11-WIFI-256', 'main', 12),
  ('IPPROM5-11-5G-256',   'main', 12),
  ('IPPROM5-13-WIFI-256', 'main', 12),
  ('IPPROM5-13-5G-256',   'main', 12),
  ('IPPROM5-13-5G-512',   'main', 12),

  -- Computers
  ('MBA-M4-512',       'main', 12),
  ('MBA-M4-15-256',    'main', 12),
  ('MBA-M5-512',       'main', 12),
  ('MBA-M5-1TB',       'main', 12),
  ('MBA-M5-15-512',    'main', 12),
  ('MBA-M5-15-1TB',    'main', 12),
  ('MBA-M5-15-24-1TB', 'main', 12),
  ('MBP-M5-16-512',    'main', 12),
  ('MBP-M5-16-1TB',    'main', 12),
  ('MBP-M5-24-1TB',    'main', 12),
  ('MBP-M5P-24-1TB',   'main', 12),
  ('MBP-M5P-24-2TB',   'main', 12),
  ('MACMINI',          'main', 12),
  ('IMAC-M1-256',      'main', 12),
  ('IMAC-M4-256',      'main', 12)

on conflict (variant, location) do nothing;
