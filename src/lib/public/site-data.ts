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
  instagram: string;
  twitter: string;
  facebook: string;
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
  instagram: "@nsue_egypt",
  twitter: "@nsue_egypt",
  facebook: "NSUE Egypt",
};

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
