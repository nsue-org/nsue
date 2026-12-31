import type { Metadata } from "next";
import React from "react";
import { PublicArticleView } from "@/components/public/PublicArticleView";
import { getPublicPostBySlug, getPublicSiteConfig } from "@/lib/public/server-data";
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from "@/lib/public/seo";
import { getPostSlug, getTwitterHandle } from "@/lib/public/site-data";
import { absoluteUrl } from "@/lib/public/site-url";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [post, siteConfig] = await Promise.all([
    getPublicPostBySlug(slug, "blog"),
    getPublicSiteConfig(),
  ]);
  const twitterHandle = getTwitterHandle(siteConfig.navigation.contact_info);
  if (!post) {
    return {
      title: "Blog & Stories",
      description: "Student stories, insights, and community articles from NSUE Egypt.",
      alternates: { canonical: `/blog/${slug}` },
    };
  }

  const title = post.seo_title || post.title;
  const description = post.seo_description || post.tagline || post.body.slice(0, 160);
  const image = post.seo_image_url || post.image_url || "/assets/website/nsue-logo.png";

  return {
    title,
    description,
    alternates: {
      canonical: `/blog/${slug}`,
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: absoluteUrl(`/blog/${slug}`),
      publishedTime: post.published_at,
      authors: post.author_name ? [post.author_name] : ["NSUE Community"],
      images: [{ url: image, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      site: twitterHandle,
      creator: twitterHandle,
      title,
      description,
      images: [image],
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublicPostBySlug(slug, "blog");
  const jsonLd = post
    ? [
        buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path: `/blog/${getPostSlug(post)}` },
        ]),
        buildArticleJsonLd(post, "blog"),
      ]
    : null;
  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <PublicArticleView
        slug={slug}
        kind="blog"
        backHref="/blog"
        backLabel="Back to Blog & Stories"
      />
    </>
  );
}
