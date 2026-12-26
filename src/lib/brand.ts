export const ROLELOOP_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.roleloop.in";

export const ROLELOOP_SUPPORT_EMAIL = "support@roleloop.in";

export const ROLELOOP_SOCIAL_LINKS = [
  {
    id: "linkedin",
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/roleloop",
  },
  {
    id: "instagram",
    label: "Instagram",
    href: "https://www.instagram.com/roleloop.in/",
  },
  {
    id: "youtube",
    label: "YouTube",
    href: "https://www.youtube.com/@RoleLoop",
  },
] as const;

export function buildRoleLoopOrganizationGraph(
  baseUrl: string = ROLELOOP_SITE_URL
) {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${normalizedBase}/#organization`,
        name: "RoleLoop",
        alternateName: [
          "RoleLoop Simulator",
          "roleloop.in",
          "RoleLoop Visual Learning Hub",
        ],
        url: `${normalizedBase}/`,
        logo: {
          "@type": "ImageObject",
          url: `${normalizedBase}/favicon-192x192.png`,
          width: 192,
          height: 192,
        },
        email: ROLELOOP_SUPPORT_EMAIL,
        description:
          "RoleLoop is a browser-based software engineering workplace simulator where students learn coding visually, ship real multi-role team sprints, and build verified portfolios.",
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: ROLELOOP_SUPPORT_EMAIL,
          availableLanguage: ["English"],
        },
        sameAs: ROLELOOP_SOCIAL_LINKS.map((link) => link.href),
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${normalizedBase}/#app`,
        name: "RoleLoop",
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web Browser",
        url: `${normalizedBase}/`,
        publisher: {
          "@id": `${normalizedBase}/#organization`,
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
        },
      },
    ],
  };
}
