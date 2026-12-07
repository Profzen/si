import { getActivePassTypes, getEventSettings } from "@/lib/event-data";
import { PublicShowcase } from "@/components/PublicShowcase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, passTypes] = await Promise.all([
    getEventSettings(),
    getActivePassTypes(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${settings.title} · ${settings.organization_name}`,
    description: settings.tagline,
    startDate: "2026-12-27T14:00:00+00:00",
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: settings.event_location,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Djidjolé, Lomé",
        addressCountry: "TG",
      },
    },
    image: ["/assets/retro/groupe-mixte.jpg", "/assets/retro/groupe-soeurs.jpg"],
    organizer: {
      "@type": "Organization",
      name: "AEEMT — Sous-section FSS-UL",
    },
    offers: passTypes.map((p) => ({
      "@type": "Offer",
      name: p.name,
      price: p.price_fcfa,
      priceCurrency: "XOF",
      availability: settings.sales_open
        ? "https://schema.org/InStock"
        : "https://schema.org/SoldOut",
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicShowcase settings={settings} passTypes={passTypes} />
    </>
  );
}
