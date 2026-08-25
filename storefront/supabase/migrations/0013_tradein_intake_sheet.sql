-- Trade-in intake, brought in line with the sheet the desk actually uses.
--
-- Emmanuel had been running trade-ins by hand over WhatsApp, pasting a numbered
-- list and asking the customer to fill it in and send it back. Two of his
-- questions the website had never asked:
--
--   4. Was this device purchased from E-MARK? (Yes / No)
--   7/8. Device you're interested in, and preferred storage
--
-- The first lets the desk pull up its own sale instead of assessing from
-- scratch. The second is the point of the whole exercise — a trade-in is the
-- first half of a sale — and it was being asked one message at a time.
--
-- Note on `condition`: the JSONB payload's `cosmetic` now carries the desk's own
-- four words (excellent / good / fair / poor) rather than the form's invented
-- three (clean / marked / damaged). Existing rows are NOT migrated — the reader
-- maps the old values (src/lib/tradein.ts, asCosmetic), so history stays
-- readable and no row has to be rewritten.

alter table public.tradein_enquiry
  add column if not exists purchased_from_emark boolean,
  add column if not exists wants_model          text,
  add column if not exists wants_storage        text;

comment on column public.tradein_enquiry.purchased_from_emark is
  'Whether E-MARK sold the device being traded in. Yes means the original sale is on record and the assessment is half done.';
comment on column public.tradein_enquiry.wants_model is
  'What the customer wants to trade towards. Lets the desk quote the trade-in and the new device in one reply.';
