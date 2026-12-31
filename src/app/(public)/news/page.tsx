"use client";

import React, { useEffect, useState } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import {
  DEFAULT_CONTACT_INFO,
  getPostSlug,
  getTwitterHandle,
} from "@/lib/public/site-data";
import "@/styles/notion-news.css";

interface NewsRelease {
  id: string;
  slug?: string | null;
  title: string;
  tagline: string;
  body: string;
  image_url: string | null;
  media_type: "image" | "illustration" | "youtube";
  external_url: string | null;
  category: string;
  published_at: string;
}

interface NewsHero {
  title: string;
  subtitle: string;
  illustration: string;
  followLabel: string;
  followUrl: string;
}

function getYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "").trim();
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith("/embed/")) return rawUrl;
    }
  } catch {
    return null;
  }
  return null;
}

export default function NewsPage() {
  const [hero, setHero] = useState<NewsHero>({
    title: "What’s New",
    subtitle: "Latest updates, releases, and improvements about the union.",
    illustration: "/assets/news/0-releases-illustration.png",
    followLabel: `Follow ${getTwitterHandle(DEFAULT_CONTACT_INFO)}`,
    followUrl: DEFAULT_CONTACT_INFO.twitter_url || "https://x.com/nsuegypt",
  });
  const [releases, setReleases] = useState<NewsRelease[]>([]);

  useEffect(() => {
    void fetch("/api/public/news")
      .then((r) => r.json())
      .then((json) => {
        if (json.hero) setHero(json.hero);
        if (Array.isArray(json.releases)) setReleases(json.releases);
      })
      .catch(() => {});
  }, []);

  return (
    <PublicShell theme="notion-neue">
      <div
        className="mx-auto max-w-[1252px] px-5 pt-10 pb-20 overflow-x-clip bg-white [&_h1]:!font-[family-name:var(--ds-font-display)] [&_h1]:!text-[40px] md:[&_h1]:!text-[64px] [&_h1]:!leading-[1.05] [&_h1]:!font-semibold"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        {/* Notion What's New Hero */}
        <section>
          <div className="REL4zG_hero">
            <img
              src={hero.illustration}
              height={160}
              width={120}
              alt=""
              className="REL4zG_heroImage"
            />
            <div className="REL4zG_heroText">
              <div style={{ display: "contents" }} className="QPCBRq_theme thoEPa_theme">
                <h1 className="Db2fhq_semanticTypography Db2fhq_variantGlobalTitle">
                  {hero.title}
                </h1>
                <p className="Db2fhq_semanticTypography Db2fhq_variantGlobalDeck REL4zG_heroDeck">
                  {hero.subtitle}
                </p>
              </div>
              <a
                href={hero.followUrl}
                target="_blank"
                rel="noreferrer"
                className="KEwpqq_inlineLink KEwpqq_colorTheme KEwpqq_underlineDisabled"
              >
                <span className="KEwpqq_linkContent">{hero.followLabel}</span>
                <span aria-hidden="true" className="XcR9Sq_arrow XcR9Sq_arrowAfter">
                  ↗
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* Live NSUE Releases Feed */}
        <section>
          {releases.map((item) => {
            const ytEmbed =
              item.media_type === "youtube" && item.image_url
                ? getYouTubeEmbedUrl(item.image_url)
                : null;
            const readMoreHref = item.external_url || `/news/${getPostSlug(item)}`;
            const isExternal = /^https?:\/\//i.test(readMoreHref);

            return (
              <article key={item.id} className="Ht_S5q_release">
                <div className="Ht_S5q_releaseMeta">
                  <div className="Ht_S5q_dateRow">
                    <time className="Ht_S5q_date">
                      {new Date(item.published_at).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </time>
                  </div>
                </div>

                <div className="Ht_S5q_content">
                  <div style={{ display: "contents" }} className="QPCBRq_theme thoEPa_theme">
                    <h2 className="Db2fhq_semanticTypography Db2fhq_variantGlobalTitleSubtle Ht_S5q_title m-0 mb-5 text-[24px] md:text-[28px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#191918]">
                      {item.title}
                    </h2>
                  </div>

                  <div className="GleVCa_richText GleVCa_sans">
                    {item.image_url ? (
                      <div className="_9WW2tG_rtSpacingS">
                        <div
                          className="GleVCa_bodyLimit"
                          style={{ "--rich-text-limit-max-width": "none" } as React.CSSProperties}
                        >
                          <figure className="UO8Rxq_figure">
                            <div className="UO8Rxq_media">
                              {ytEmbed ? (
                                <iframe
                                  src={ytEmbed}
                                  title={item.title}
                                  className="w-full aspect-video rounded-[12px] border-0"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              ) : (
                                <img
                                  alt={item.title}
                                  loading="lazy"
                                  width={2400}
                                  height={1800}
                                  className="next-image T2IC6a_image"
                                  src={item.image_url}
                                />
                              )}
                            </div>
                          </figure>
                        </div>
                      </div>
                    ) : null}

                    {item.tagline ? (
                      <div
                        className="GleVCa_bodyLimit"
                        style={{ "--rich-text-limit-max-width": "none" } as React.CSSProperties}
                      >
                        <p className="GleVCa_paragraph">
                          <strong className="GleVCa_strong">{item.tagline}</strong>
                        </p>
                      </div>
                    ) : null}

                    {item.body ? (
                      <div
                        className="GleVCa_bodyLimit"
                        style={{ "--rich-text-limit-max-width": "none" } as React.CSSProperties}
                      >
                        <p className="GleVCa_paragraph whitespace-pre-line">{item.body}</p>
                      </div>
                    ) : null}

                    <div
                      className="GleVCa_bodyLimit"
                      style={{ "--rich-text-limit-max-width": "none" } as React.CSSProperties}
                    >
                      <p className="GleVCa_paragraph">
                        <a
                          href={readMoreHref}
                          target={isExternal ? "_blank" : "_self"}
                          rel={isExternal ? "noreferrer" : undefined}
                          className="KEwpqq_inlineLink KEwpqq_colorInherit"
                        >
                          <span className="KEwpqq_linkContent">Read more</span>
                          <span aria-hidden="true" className="XcR9Sq_arrow XcR9Sq_arrowAfter">
                            ↗
                          </span>
                        </a>
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </PublicShell>
  );
}
