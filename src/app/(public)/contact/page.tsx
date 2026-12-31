"use client";

import React, { useEffect, useState } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { SupportIntakeForm } from "@/components/public/SupportIntakeForm";
import {
  DEFAULT_CONTACT_INFO,
  getActiveSocialLinks,
  type PublicContactInfo,
  type PublicExecutiveEntry,
} from "@/lib/public/site-data";
import { SocialIcon } from "@/components/public/SocialIcons";
import "@/styles/notion-events.css";
import "@/styles/notion-nonprofits.css";

const POSITION_IMAGE_MAP: Record<string, string> = {
  President: "/assets/executives/president.svg",
  "Vice President": "/assets/executives/vice-president.svg",
  "General Secretary": "/assets/executives/general-secretary.svg",
  "Education Secretary 1": "/assets/executives/education-1.svg",
  "Education Secretary 2": "/assets/executives/education-2.svg",
  "PRO 1": "/assets/executives/pro-1.svg",
  "PRO 2": "/assets/executives/pro-1.svg",
  "Financial Secretary": "/assets/executives/financial-secretary.svg",
  "International Affairs Secretary": "/assets/executives/international-affairs.svg",
  "Women Affairs Secretary": "/assets/executives/women-affairs.svg",
  "Social Secretary": "/assets/executives/social-secretary.svg",
  "Sports Secretary": "/assets/executives/sports-secretary.svg",
};

const FALLBACK_EXECUTIVES = [
  {
    name: "Musami Umar Musami",
    detail: "President · Overall union leadership & institutional representation",
    image: "/assets/executives/president.svg",
  },
  {
    name: "Abdul Quadri Olayanju",
    detail: "Vice President · Executive coordination & council supervision",
    image: "/assets/executives/vice-president.svg",
  },
  {
    name: "Adam Ayinde Sulaiman",
    detail: "General Secretary · Secretariat operations & official records",
    image: "/assets/executives/general-secretary.svg",
  },
  {
    name: "Education Secretary 1",
    detail: "Academic welfare, university mapping & student support",
    image: "/assets/executives/education-1.svg",
  },
  {
    name: "Aliyu Abdulkabir",
    detail: "Education Secretary 2 · University liaison & academic briefings",
    image: "/assets/executives/education-2.svg",
  },
  {
    name: "AbdulQahhar Sulaiman",
    detail: "PRO 1 · Official announcements, media & student communications",
    image: "/assets/executives/pro-1.svg",
  },
  {
    name: "Adam Oluwapelumi Luqman",
    detail: "Financial Secretary · Union budgets & financial accountability",
    image: "/assets/executives/financial-secretary.svg",
  },
  {
    name: "Oshoala Muhammed Soibul Fathi",
    detail: "International Affairs · Diplomatic, consular & external relations",
    image: "/assets/executives/international-affairs.svg",
  },
  {
    name: "Aisha Adams",
    detail: "Women Affairs Secretary · Female student welfare & outreach",
    image: "/assets/executives/women-affairs.svg",
  },
  {
    name: "Social Secretary",
    detail: "Cultural, social & student community programmes",
    image: "/assets/executives/social-secretary.svg",
  },
  {
    name: "LabeeB Olamilekan Bello",
    detail: "Sports Secretary · Inter-university tournaments & athletics",
    image: "/assets/executives/sports-secretary.svg",
  },
];

export default function ContactPage() {
  const [contactInfo, setContactInfo] = useState<PublicContactInfo>(DEFAULT_CONTACT_INFO);
  const [execCards, setExecCards] = useState(FALLBACK_EXECUTIVES);

  useEffect(() => {
    let active = true;
    void fetch("/api/public/site")
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.navigation?.contact_info) {
          setContactInfo({ ...DEFAULT_CONTACT_INFO, ...json.navigation.contact_info });
        }
        if (Array.isArray(json?.executives) && json.executives.length > 0) {
          setExecCards(
            (json.executives as PublicExecutiveEntry[]).map((e) => ({
              name: e.full_name,
              detail: `${e.position_title} · ${e.office_name}`,
              image:
                POSITION_IMAGE_MAP[e.position_title] ??
                "/assets/executives/general-secretary.svg",
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicShell theme="notion-neue">
      <div
        className="mx-auto max-w-[1252px] px-5 pt-10 pb-20 overflow-x-clip bg-white [&_h1]:!font-[family-name:var(--ds-font-display)] [&_h1]:!text-[40px] md:[&_h1]:!text-[64px] [&_h1]:!leading-[1.05] [&_h1]:!font-semibold"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        <div className="-AT2qq_sections">
          {/* Union Contact Hero */}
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
                  <h1 className="EBeCla_heading">Union Contact</h1>
                  <p className="EBeCla_subheading">
                    Nigerian Students&apos; Union in Egypt (NSUE) — Official Secretariat &amp; Executive Council Directory.
                  </p>
                </div>

                {/* Official Phone, Email & Social Handles — Notion 3-Column Aligned Grid */}
                <div
                  className="e8A4vG_row mt-10 pb-10 border-b border-black/10"
                  style={{ "--row-item-count": 3 } as React.CSSProperties}
                >
                  <article className="surface surfaceNeutral CFFfpW_surfaceNeutral cFn49q_block cFn49q_blockIsSurfaceNeutral h-full">
                    <div className="cFn49q_blockStack cFn49q_directionColumn p-6 flex flex-col justify-between h-full gap-4">
                      <div className="space-y-2">
                        <div className="Db2fhq_semanticTypography Db2fhq_variantGlobalContext">
                          Secretariat Phone
                        </div>
                        <a
                          href={`tel:${(contactInfo.phone || "+201206958100").replace(/\s+/g, "")}`}
                          className="block text-[30px] md:text-[34px] font-bold tracking-[-0.02em] leading-[1.1] text-black no-underline hover:underline"
                        >
                          {contactInfo.phone || "+201206958100"}
                        </a>
                      </div>
                      <p className="m-0 text-[13px] text-[#78736f]">
                        Direct union secretariat line
                      </p>
                    </div>
                  </article>

                  <article className="surface surfaceNeutral CFFfpW_surfaceNeutral cFn49q_block cFn49q_blockIsSurfaceNeutral h-full">
                    <div className="cFn49q_blockStack cFn49q_directionColumn p-6 flex flex-col justify-between h-full gap-4">
                      <div className="space-y-2">
                        <div className="Db2fhq_semanticTypography Db2fhq_variantGlobalContext">
                          Official Email
                        </div>
                        <a
                          href={`mailto:${contactInfo.email}`}
                          className="block text-[20px] md:text-[22px] font-semibold leading-[1.25] text-black no-underline hover:underline break-all"
                        >
                          {contactInfo.email}
                        </a>
                      </div>
                      <p className="m-0 text-[13px] text-[#78736f]">
                        General enquiries &amp; student support
                      </p>
                    </div>
                  </article>

                  <article className="surface surfaceNeutral CFFfpW_surfaceNeutral cFn49q_block cFn49q_blockIsSurfaceNeutral h-full">
                    <div className="cFn49q_blockStack cFn49q_directionColumn p-6 flex flex-col justify-between h-full gap-4">
                      <div className="space-y-3">
                        <div className="Db2fhq_semanticTypography Db2fhq_variantGlobalContext">
                          Social Media
                        </div>
                        <ul className="list-none p-0 m-0 flex flex-col gap-2">
                          {getActiveSocialLinks(contactInfo).map((social) => (
                            <li key={social.key}>
                              <a
                                href={social.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-[15px] font-medium leading-[1.3] text-black no-underline hover:underline"
                              >
                                <SocialIcon
                                  platform={social.key}
                                  size={16}
                                  className="shrink-0 text-[#37352f]"
                                />
                                <span>{social.label}</span>
                                <span className="text-[13px] font-normal text-[#78736f]">
                                  {social.handle}
                                </span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                      {!contactInfo.linkedin_url ? (
                        <div className="text-[12px] text-[#78736f]">
                          LinkedIn — Coming soon
                        </div>
                      ) : null}
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </section>

          {/* Live Student Feedback & Support Intake */}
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
              <div className="mt-10">
                <SupportIntakeForm />
              </div>
            </div>
          </section>

          {/* Executive Council Profiles Grid */}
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
              <div className="_1GwQ4W_container" style={{ marginTop: "40px" }}>
                <div className="_1GwQ4W_header">
                  <h2
                    className="s4Stoa_typography SaZuHq_heading"
                    style={
                      {
                        "--typography-font": "var(--tatami-typography-sans-700-bold-font)",
                        "--typography-font-sm": "var(--tatami-typography-sans-800-bold-font)",
                        "--typography-letter-spacing":
                          "var(--tatami-typography-sans-700-bold-letter-spacing)",
                        "--typography-letter-spacing-sm":
                          "var(--tatami-typography-sans-800-bold-letter-spacing)",
                        "--typography-color": "var(--tatami-color-black)",
                      } as React.CSSProperties
                    }
                  >
                    Executive Council
                  </h2>
                </div>

                <div className="_1GwQ4W_grid">
                  {execCards.map((exec) => (
                    <div key={`${exec.name}-${exec.detail}`} className="uD7svG_card flex flex-col">
                      <div
                        className="uD7svG_cardMedia _50BQ0W_media"
                        style={{ "--aspect-ratio": "1.7777777777777777" } as React.CSSProperties}
                      >
                        <img
                          alt={exec.name}
                          loading="lazy"
                          width={640}
                          height={360}
                          className="next-image"
                          src={exec.image}
                        />
                      </div>
                      <div className="mt-6 px-5 pb-6 space-y-1.5">
                        <h3 className="Db2fhq_semanticTypography Db2fhq_variantCardTitle m-0 text-[18px] font-bold leading-[1.3] text-black">
                          {exec.name}
                        </h3>
                        <p className="Db2fhq_semanticTypography Db2fhq_variantCardContext m-0 text-[14px] font-normal leading-[1.45] text-[#78736f]">
                          {exec.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
