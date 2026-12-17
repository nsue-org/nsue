"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { getPostSlug } from "@/lib/public/site-data";
import "@/styles/notion-events.css";

interface BlogPost {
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

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    void fetch("/api/public/news?kind=blog")
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.releases)) setPosts(json.releases);
      })
      .catch(() => {});
  }, []);

  return (
    <PublicShell theme="notion-neue">
      <div
        className="mx-auto max-w-[1252px] px-5 pt-10 pb-20 overflow-x-clip bg-white [&_h1]:!font-[family-name:var(--ds-font-display)] [&_h1]:!text-[40px] md:[&_h1]:!text-[64px] [&_h1]:!leading-[1.05] [&_h1]:!font-semibold"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        <div className="-AT2qq_sections">
          <section>
            <div
              className="UKJ8ba_limit UKJ8ba_limitL"
              style={
                {
                  "--limit-s": "620px",
                  "--limit-m": "940px",
                  "--limit-l": "1392px",
                  "--limit-1080": "1080px",
                } as React.CSSProperties
              }
            >
              <div className="EBeCla_container">
                <div className="EBeCla_hero">
                  <h1 className="EBeCla_heading">NSUE Blog &amp; Stories</h1>
                  <p className="EBeCla_subheading">
                    Official stories, student spotlights, and union announcements from Nigerian students across Egypt.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div
              className="UKJ8ba_limit UKJ8ba_limitL"
              style={
                {
                  "--limit-s": "620px",
                  "--limit-m": "940px",
                  "--limit-l": "1392px",
                  "--limit-1080": "1080px",
                } as React.CSSProperties
              }
            >
              <div className="_1GwQ4W_container">
                <div className="_1GwQ4W_grid">
                  {posts.map((post) => {
                    const href = `/blog/${getPostSlug(post)}`;
                    const img =
                      post.media_type === "youtube" || !post.image_url
                        ? "/assets/events/nsue-orientation.svg"
                        : post.image_url;

                    return (
                      <div key={post.id} className="uD7svG_card">
                        <Link
                          href={href}
                          className="uD7svG_cardAnchor"
                          aria-label={post.title}
                        >
                          &nbsp;
                        </Link>
                        <div
                          className="uD7svG_cardMedia _50BQ0W_media"
                          style={{ "--aspect-ratio": "1.7777777777777777" } as React.CSSProperties}
                        >
                          <img
                            alt={post.title}
                            loading="lazy"
                            width={808}
                            height={454}
                            className="next-image"
                            src={img}
                          />
                        </div>
                        <div className="mt-6 px-5 pb-6 space-y-1.5">
                          <h3 className="Db2fhq_semanticTypography Db2fhq_variantCardTitle m-0 text-[18px] font-bold leading-[1.3] text-black">
                            {post.title}
                          </h3>
                          <p className="Db2fhq_semanticTypography Db2fhq_variantCardContext m-0 text-[14px] font-normal leading-[1.45] text-[#78736f]">
                            {post.tagline || post.category}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
