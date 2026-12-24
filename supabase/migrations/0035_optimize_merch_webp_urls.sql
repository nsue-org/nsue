-- 0035: Switch seeded merch mockups to optimized WebP assets (61.96 MB -> 785 KB)
update public.id_card_merch_catalog set image_url = '/assets/merch/pin-1.webp', hero_image_url = '/assets/merch/pin-hero.webp' where slug = 'pin-official-crest';
update public.id_card_merch_catalog set image_url = '/assets/merch/pin-2.webp' where slug = 'pin-nigeria-map';
update public.id_card_merch_catalog set image_url = '/assets/merch/pin-3.webp' where slug = 'pin-nigerian-flag';
update public.id_card_merch_catalog set image_url = '/assets/merch/cap-crest-black.webp', hero_image_url = '/assets/merch/cap-hero.webp' where slug = 'cap-black-embroidered';
update public.id_card_merch_catalog set image_url = '/assets/merch/cap-crest-white.webp', hero_image_url = '/assets/merch/cap-hero.webp' where slug = 'cap-classic-white';
update public.id_card_merch_catalog set image_url = '/assets/merch/cap-crest-green.webp', hero_image_url = '/assets/merch/cap-hero.webp' where slug = 'cap-nigerian-green';
update public.id_card_merch_catalog set image_url = '/assets/merch/cap-line-white.webp', hero_image_url = '/assets/merch/cap-hero.webp' where slug = 'cap-line-white';
update public.id_card_merch_catalog set image_url = '/assets/merch/cap-line-black.webp', hero_image_url = '/assets/merch/cap-hero.webp' where slug = 'cap-line-black';
update public.id_card_merch_catalog set image_url = '/assets/merch/polo-white.webp', hero_image_url = '/assets/merch/polo-hero.webp' where slug = 'polo-classic-white';
update public.id_card_merch_catalog set image_url = '/assets/merch/polo-black.webp', hero_image_url = '/assets/merch/polo-hero.webp' where slug = 'polo-stealth-black';
update public.id_card_merch_catalog set image_url = '/assets/merch/polo-green.webp', hero_image_url = '/assets/merch/polo-hero.webp' where slug = 'polo-emerald-green';
