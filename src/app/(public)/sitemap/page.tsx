import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { DOC_ARTICLES, DOC_CHAPTERS } from "@/data/help-docs";
import { getPublicPosts } from "@/lib/public/server-data";
import { getPostSlug } from "@/lib/public/site-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Sitemap",
  description:
    "Browse all public pages, student services, help guides, news, and blog posts on the Nigerian Students' Union in Egypt (NSUE) portal.",
  alternates: { canonical: "/sitemap" },
  openGraph: {
    title: "Sitemap | NSUE",
    description:
      "Complete directory of NSUE public pages, student services, help guides, news, and blog posts.",
    url: "/sitemap",
    type: "website",
  },
};

const CORE_PAGES = [
  { label: "Home", href: "/", description: "NSUE landing page, overview, and announcements" },
  { label: "News & Updates", href: "/news", description: "Official union announcements and bulletins" },
  { label: "Blog & Stories", href: "/blog", description: "Student stories, features, and commentary" },
  { label: "Events", href: "/events", description: "Upcoming gatherings, cultural nights, and seminars" },
  { label: "Help & Docs", href: "/help", description: "Student handbook, admissions, and residence guides" },
  { label: "Contact Secretariat", href: "/contact", description: "Reach NSUE executives or submit a support request" },
  { label: "Donate", href: "/donate", description: "Support Nigerian students in Egypt" },
  { label: "Give in Kind", href: "/give-in-kind", description: "Contribute books, supplies, or services" },
];

const SERVICE_PAGES = [
  { label: "NSUE ID Card Portal", href: "/id-card", description: "Apply for or verify your official NSUE student ID" },
  { label: "Business Directory", href: "/directory", description: "Student-owned businesses and services across Egypt" },
  { label: "Freelancing Hub", href: "/freelance", description: "Student freelancers, skills, and project opportunities" },
  { label: "Sports Tryouts", href: "/sports-tryouts", description: "Register for NSUE athletics and team tryouts" },
  { label: "Membership & Plans", href: "/pricing", description: "Union membership tiers and chapter benefits" },
  { label: "Developer & Platform", href: "/product/dev", description: "NSUE digital infrastructure and tooling" },
];

export default async function SitemapPage() {
  const staticDocSlugs = new Set(DOC_ARTICLES.map((a) => a.slug));

  let newsLinks: { label: string; href: string }[] = [];
  let blogLinks: { label: string; href: string }[] = [];
  let extraHelpLinks: { label: string; href: string }[] = [];

  try {
    const posts = await getPublicPosts(["news", "blog", "help"]);
    for (const post of posts) {
      const slug = getPostSlug(post);
      if (post.kind === "news") {
        newsLinks.push({ label: post.title, href: `/news/${slug}` });
      } else if (post.kind === "blog") {
        blogLinks.push({ label: post.title, href: `/blog/${slug}` });
      } else if (post.kind === "help" && !staticDocSlugs.has(slug)) {
        extraHelpLinks.push({ label: post.title, href: `/help/${slug}` });
      }
    }
  } catch {
    // Gracefully omit dynamic posts if database is unavailable
  }

  return (
    <PublicShell theme="notion-neue">
      <div className="mx-auto max-w-[1100px] px-5 md:px-10 py-14 md:py-20">
        <header className="mb-12 border-b border-[var(--ds-border-hairline)] pb-8">
          <p className="text-[13px] font-medium uppercase tracking-wider text-[var(--ds-text-muted)] m-0 mb-2">
            Site Directory
          </p>
          <h1 className="text-[32px] md:text-[42px] font-bold tracking-tight leading-[1.15] text-[var(--ds-text-primary)] m-0 mb-3">
            Sitemap
          </h1>
          <p className="text-[16px] leading-[24px] text-[var(--ds-text-muted)] max-w-[660px] m-0">
            Browse every public page, student service, and guide on the NSUE portal. For search
            engines, the XML index is available at{" "}
            <a
              href="/sitemap.xml"
              className="text-[var(--ds-text-primary)] underline underline-offset-2 hover:opacity-80"
            >
              /sitemap.xml
            </a>
            .
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-14">
          <section aria-labelledby="sitemap-core">
            <h2
              id="sitemap-core"
              className="text-[18px] font-semibold text-[var(--ds-text-primary)] m-0 mb-4"
            >
              Main Pages
            </h2>
            <ul className="list-none p-0 m-0 space-y-3">
              {CORE_PAGES.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[15px] font-medium text-[var(--ds-text-primary)] hover:underline"
                  >
                    {item.label}
                  </Link>
                  <p className="text-[13px] text-[var(--ds-text-muted)] m-0 mt-0.5">
                    {item.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="sitemap-services">
            <h2
              id="sitemap-services"
              className="text-[18px] font-semibold text-[var(--ds-text-primary)] m-0 mb-4"
            >
              Student Services &amp; Programs
            </h2>
            <ul className="list-none p-0 m-0 space-y-3">
              {SERVICE_PAGES.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[15px] font-medium text-[var(--ds-text-primary)] hover:underline"
                  >
                    {item.label}
                  </Link>
                  <p className="text-[13px] text-[var(--ds-text-muted)] m-0 mt-0.5">
                    {item.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section aria-labelledby="sitemap-help" className="mb-14">
          <h2
            id="sitemap-help"
            className="text-[20px] font-semibold text-[var(--ds-text-primary)] m-0 mb-6 pb-2 border-b border-[var(--ds-border-hairline)]"
          >
            Help &amp; Student Guides
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {DOC_CHAPTERS.map((chapter) => {
              const articles = DOC_ARTICLES.filter((a) => a.chapterId === chapter.id);
              if (articles.length === 0) return null;
              return (
                <div key={chapter.id}>
                  <h3 className="text-[14px] font-semibold text-[var(--ds-text-primary)] m-0 mb-2.5">
                    {chapter.title}
                  </h3>
                  <ul className="list-none p-0 m-0 space-y-1.5">
                    {articles.map((article) => {
                      const href = article.slug === "overview" ? "/help" : `/help/${article.slug}`;
                      return (
                        <li key={article.slug}>
                          <Link
                            href={href}
                            className="text-[14px] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:underline"
                          >
                            {article.shortTitle || article.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {extraHelpLinks.length > 0 ? (
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--ds-text-primary)] m-0 mb-2.5">
                  Additional Guides
                </h3>
                <ul className="list-none p-0 m-0 space-y-1.5">
                  {extraHelpLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[14px] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </section>

        {(newsLinks.length > 0 || blogLinks.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {newsLinks.length > 0 ? (
              <section aria-labelledby="sitemap-news">
                <h2
                  id="sitemap-news"
                  className="text-[18px] font-semibold text-[var(--ds-text-primary)] m-0 mb-4 pb-2 border-b border-[var(--ds-border-hairline)]"
                >
                  News &amp; Updates
                </h2>
                <ul className="list-none p-0 m-0 space-y-2">
                  {newsLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[14px] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {blogLinks.length > 0 ? (
              <section aria-labelledby="sitemap-blog">
                <h2
                  id="sitemap-blog"
                  className="text-[18px] font-semibold text-[var(--ds-text-primary)] m-0 mb-4 pb-2 border-b border-[var(--ds-border-hairline)]"
                >
                  Blog &amp; Stories
                </h2>
                <ul className="list-none p-0 m-0 space-y-2">
                  {blogLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[14px] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
