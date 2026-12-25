-- 0039: Update honorary ID card fee from 150 EGP to 200 EGP.
alter table public.id_card_settings
  alter column honorary_card_fee set default 200;

update public.id_card_settings
set honorary_card_fee = 200,
    updated_at = now();
