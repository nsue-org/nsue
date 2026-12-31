-- Update official NSUE social media handles and URLs in public_navigation_settings.contact_info
-- LinkedIn is intentionally left empty until the official page launches so it stays out of JSON-LD sameAs and UI links.
update public.public_navigation_settings
set contact_info = coalesce(contact_info, '{}'::jsonb) || jsonb_build_object(
  'facebook', 'NSUE Egypt',
  'facebook_url', 'https://www.facebook.com/profile.php?id=61598178274374',
  'instagram', '@nsuegypt',
  'instagram_url', 'https://www.instagram.com/nsuegypt/',
  'tiktok', '@nsuegypt',
  'tiktok_url', 'https://www.tiktok.com/@nsuegypt',
  'twitter', '@nsuegypt',
  'twitter_url', 'https://x.com/nsuegypt',
  'youtube', '@nsuegypt',
  'youtube_url', 'https://www.youtube.com/@nsuegypt',
  'linkedin', '',
  'linkedin_url', ''
);
