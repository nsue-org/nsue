export interface PublicNavLink {
  label: string;
  href: string;
  enabled: boolean;
}

export interface PublicFooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export interface PublicResourcesGroups {
  unionFor: { label: string; href: string }[];
  discover: { label: string; href: string }[];
  learn: { label: string; href: string }[];
}

export interface PublicContactInfo {
  email: string;
  phone: string;
  facebook: string;
  facebook_url?: string;
  instagram: string;
  instagram_url?: string;
  tiktok?: string;
  tiktok_url?: string;
  twitter: string;
  twitter_url?: string;
  youtube?: string;
  youtube_url?: string;
  linkedin?: string;
  linkedin_url?: string;
}

export type SocialPlatformKey =
  | "facebook"
  | "instagram"
  | "tiktok"
  | "twitter"
  | "youtube"
  | "linkedin";

export interface SocialLinkItem {
  key: SocialPlatformKey;
  label: string;
  handle: string;
  url: string;
}

export interface HomepageConfig {
  heroTitle: string;
  heroSubtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface PublicBannerSettings {
  banner_enabled: boolean;
  banner_badge: string;
  banner_text: string;
  banner_link_label: string;
  banner_link_href: string;
  banner_priority?: number;
  banner_starts_at?: string | null;
  banner_ends_at?: string | null;
}

export interface PublicExecutiveEntry {
  full_name: string;
  office_name: string;
  position_title: string;
}

export interface PublicPost {
  id: string;
  workspace_id: string;
  kind: "news" | "blog" | "event" | "help";
  slug: string | null;
  title: string;
  tagline: string;
  body: string;
  image_url: string | null;
  media_type: "image" | "illustration" | "youtube";
  external_url: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  category: string;
  tags?: string[];
  author_name?: string | null;
  event_date: string | null;
  location: string | null;
  is_published: boolean;
  is_featured?: boolean;
  is_archived?: boolean;
  scheduled_for?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_image_url?: string | null;
  published_at: string;
  updated_at?: string;
}

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfig = {
  heroTitle: "One union. Every Nigerian student in Egypt.",
  heroSubtitle:
    "Your official portal for student welfare, academic guidance, campus representation, and union governance across Egypt.",
  primaryCtaLabel: "Explore Student Guides",
  primaryCtaHref: "/help",
  secondaryCtaLabel: "Upcoming Events",
  secondaryCtaHref: "/events",
};

export const DEFAULT_HEADER_LINKS: PublicNavLink[] = [
  { label: "Docs & Help", href: "/help", enabled: true },
  { label: "News", href: "/news", enabled: true },
  { label: "Blog", href: "/blog", enabled: true },
  { label: "Events", href: "/events", enabled: true },
  { label: "Donate", href: "/donate", enabled: true },
  { label: "Contact", href: "/contact", enabled: true },
];

export const DEFAULT_RESOURCES_GROUPS: PublicResourcesGroups = {
  unionFor: [
    { label: "Student ID Card Portal", href: "/id-card" },
    { label: "Sports Tryouts", href: "/sports-tryouts" },
    { label: "Executive Portal", href: "/workspace/login" },
  ],
  discover: [
    { label: "What's New", href: "/news" },
    { label: "Blog & Stories", href: "/blog" },
    { label: "Events & Sessions", href: "/events" },
    { label: "Student Business Directory", href: "/directory" },
    { label: "Freelancing Hub", href: "/freelance" },
  ],
  learn: [
    { label: "NSUE Handbook & Docs", href: "/help" },
    { label: "University & Visa Guides", href: "/help/how-to-apply-for-university" },
    { label: "Support & Donate", href: "/donate" },
    { label: "Union Contact", href: "/contact" },
  ],
};

export const DEFAULT_FOOTER_COLUMNS: PublicFooterColumn[] = [
  {
    title: "Union",
    links: [
      { label: "Home", href: "/" },
      { label: "News & Updates", href: "/news" },
      { label: "Blog & Stories", href: "/blog" },
      { label: "Events", href: "/events" },
      { label: "Donate", href: "/donate" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "NSUE ID Card Portal", href: "/id-card" },
      { label: "Business Directory", href: "/directory" },
      { label: "Freelancing Hub", href: "/freelance" },
      { label: "Sports Tryouts", href: "/sports-tryouts" },
      { label: "Help & Docs", href: "/help" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "About NSUE", href: "/help/about-nsue-governance" },
      { label: "University Guides", href: "/help/all-universities-in-egypt" },
      { label: "Executive Login", href: "/workspace/login" },
    ],
  },
  {
    title: "Get involved",
    links: [
      { label: "Support a student", href: "/donate" },
      { label: "Give in kind", href: "/give-in-kind" },
      { label: "Contact Secretariat", href: "/contact" },
    ],
  },
];

export const DEFAULT_CONTACT_INFO: PublicContactInfo = {
  email: "nsue.secretariat@gmail.com",
  phone: "+201206958100",
  facebook: "NSUE Egypt",
  facebook_url: "https://www.facebook.com/profile.php?id=61598178274374",
  instagram: "@nsuegypt",
  instagram_url: "https://www.instagram.com/nsuegypt/",
  tiktok: "@nsuegypt",
  tiktok_url: "https://www.tiktok.com/@nsuegypt",
  twitter: "@nsuegypt",
  twitter_url: "https://x.com/nsuegypt",
  youtube: "@nsuegypt",
  youtube_url: "https://www.youtube.com/@nsuegypt",
  linkedin: "",
  linkedin_url: "",
};

function sanitizeHttpUrl(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

export function getActiveSocialLinks(
  contact?: Partial<PublicContactInfo> | null
): SocialLinkItem[] {
  const info: PublicContactInfo = {
    ...DEFAULT_CONTACT_INFO,
    ...(contact ?? {}),
  };

  const candidates: Array<{
    key: SocialPlatformKey;
    label: string;
    handle: string;
    url: string;
  }> = [
    {
      key: "instagram",
      label: "Instagram",
      handle: info.instagram || "@nsuegypt",
      url: sanitizeHttpUrl(info.instagram_url),
    },
    {
      key: "facebook",
      label: "Facebook",
      handle: info.facebook || "NSUE Egypt",
      url: sanitizeHttpUrl(info.facebook_url),
    },
    {
      key: "tiktok",
      label: "TikTok",
      handle: info.tiktok || "@nsuegypt",
      url: sanitizeHttpUrl(info.tiktok_url),
    },
    {
      key: "twitter",
      label: "X (Twitter)",
      handle: info.twitter || "@nsuegypt",
      url: sanitizeHttpUrl(info.twitter_url),
    },
    {
      key: "youtube",
      label: "YouTube",
      handle: info.youtube || "@nsuegypt",
      url: sanitizeHttpUrl(info.youtube_url),
    },
    {
      key: "linkedin",
      label: "LinkedIn",
      handle: info.linkedin || "NSUE Egypt",
      url: sanitizeHttpUrl(info.linkedin_url),
    },
  ];

  return candidates.filter((item) => Boolean(item.url));
}

export function getSocialSameAsUrls(
  contact?: Partial<PublicContactInfo> | null
): string[] {
  return getActiveSocialLinks(contact).map((item) => item.url);
}

export function getTwitterHandle(
  contact?: Partial<PublicContactInfo> | null
): string {
  const raw = (contact?.twitter ?? DEFAULT_CONTACT_INFO.twitter).trim();
  if (!raw) return "@nsuegypt";
  return raw.startsWith("@") ? raw : `@${raw}`;
}

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function getPostSlug(post: { id: string; slug?: string | null; title: string }): string {
  if (post.slug && post.slug.trim()) return post.slug.trim();
  const base = slugifyTitle(post.title) || "post";
  return `${base}-${post.id.slice(0, 6)}`;
}

export function isBannerActiveNow(banner: PublicBannerSettings): boolean {
  if (!banner.banner_enabled) return false;
  const now = Date.now();
  if (banner.banner_starts_at) {
    const start = new Date(banner.banner_starts_at).getTime();
    if (!Number.isNaN(start) && now < start) return false;
  }
  if (banner.banner_ends_at) {
    const end = new Date(banner.banner_ends_at).getTime();
    if (!Number.isNaN(end) && now > end) return false;
  }
  return true;
}

export interface PublicPostRecord {
  id: string;
  workspace_id: string;
  kind: "news" | "blog" | "event" | "help";
  slug?: string | null;
  title: string;
  tagline: string;
  body: string;
  image_url: string | null;
  media_type?: "image" | "illustration" | "youtube";
  external_url?: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  category: string;
  tags?: string[];
  author_name?: string | null;
  event_date: string | null;
  location: string | null;
  is_published: boolean;
  is_featured?: boolean;
  is_archived?: boolean;
  scheduled_for?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_image_url?: string | null;
  published_at: string;
  updated_at?: string;
}
