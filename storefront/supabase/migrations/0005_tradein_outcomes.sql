-- Trade-in: record what the device actually was, and what the desk actually paid.
--
-- 0004 stored a device family ("iPhone") and an age band ("iPhone 12–14"),
-- because that was all the form asked for. The photo-led intake reads the exact
-- model, storage, battery health and serial off the device's own About screen,
-- and those do not fit in `family` / `age_band` without lying about what the
-- column means.
--
-- The outcome columns are the more important half. The plan is that trade-in
-- starts by grading and handing off to a person, and *earns* the right to quote
-- later — but that only works if what the desk settles on is written back here.
-- Without these columns the valuation table can never be anything but somebody's
-- guess, because there is no record of a single real trade to derive it from.
-- See src/lib/tradein-history.ts.

alter table public.tradein_enquiry
  add column if not exists model          text,
  add column if not exists storage        text,
  add column if not exists battery_health integer,
  add column if not exists serial         text,
  add column if not exists photo_count    integer not null default 0,
  add column if not exists specs_verified boolean not null default false,
  add column if not exists observations   text,
  add column if not exists disputed       text;

-- What the desk did with it. `offered` is what was quoted to the customer;
-- `settled` is what the trade actually completed at, which is the only figure
-- worth learning from — an offer that was declined tells you the number was
-- wrong. Kwacha, whole units.
alter table public.tradein_enquiry
  add column if not exists offered             numeric(12,2),
  add column if not exists settled             numeric(12,2),
  add column if not exists grade_on_inspection text,
  add column if not exists closed_at           timestamptz;

comment on column public.tradein_enquiry.family is
  'Legacy: device family from the pre-photo form. New enquiries write `model` instead.';
comment on column public.tradein_enquiry.age_band is
  'Legacy: rough age band from the pre-photo form. New enquiries write `storage`.';
comment on column public.tradein_enquiry.grade is
  'Grade at intake, computed server-side from the recorded condition. Never supplied by the client or by the assistant''s prose.';
comment on column public.tradein_enquiry.grade_on_inspection is
  'Grade after a human had the device in hand. Where this disagrees with `grade`, the remote grading was wrong — worth watching.';
comment on column public.tradein_enquiry.settled is
  'What the completed trade was valued at. The sole input to history-derived estimates.';

-- The history lookup asks: "what have we settled at for this model in this
-- grade?" — so that is the index.
create index if not exists tradein_enquiry_history_idx
  on public.tradein_enquiry (model, grade)
  where settled is not null;
