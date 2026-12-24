-- 0038: Set official NSUE InstaPay phone number so it displays directly below
-- nsue@instapay on the ID card payment step.
update public.id_card_settings
set instapay_phone = '+201206958100'
where coalesce(trim(instapay_phone), '') = '';
