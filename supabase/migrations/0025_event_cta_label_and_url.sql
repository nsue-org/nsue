-- Add customizable CTA button label and link URL to public_posts (primarily for events)

alter table public.public_posts
  add column if not exists cta_label text,
  add column if not exists cta_url text;
