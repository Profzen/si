"use client";

import { useState, useRef } from "react";
import type { EventSettings, PassType } from "@/lib/event-data";

interface PublicShowcaseProps {
  settings: EventSettings;
  passTypes: PassType[];
}

interface RetroPhoto {
  src: string;
  alt: string;
  caption: string;
  featured?: boolean;
}

const RETRO_GALLERY: RetroPhoto[] = [
  {
    src: "/assets/retro/parole-partage.jpg",
    alt: "Intervention et partage au micro lors de l'édition précédente AEEMT-FSS",
    caption: "Prise de parole & partage",
    featured: true,
  },
  {
    src: "/assets/retro/convivialite-table.jpg",
    alt: "Sourire convivial autour de la table à la soirée d'intégration",
    caption: "Convivialité à table",
  },
  {
    src: "/assets/retro/photocall-duo.jpg",
    alt: "Étudiants devant le photocall Cocktails d'intégration AEEMT-FSS",
    caption: "Instants au photocall",
  },
  {
    src: "/assets/retro/discours-hommage.jpg",
    alt: "Mot de bienvenue et hommage lors de la soirée AEEMT-FSS",
    caption: "Hommage & reconnaissance",
  },
  {
    src: "/assets/retro/elegance-fraternite.jpg",
    alt: "Deux participantes souriantes en tenues de fête",
    caption: "Élégance & fraternité",
  },
  {
    src: "/assets/retro/echange-salle.jpg",
    alt: "Échange chaleureux dans la salle de réception",
    caption: "Échanges en salle",
  },
  {
    src: "/assets/retro/portrait-promotion.jpg",
    alt: "Portrait d'une participante devant le mur AEEMT-FSS",
    caption: "Souvenirs de promotion",
  },
];

function formatPrice(amount: number, currency: string) {
  return `${new Intl.NumberFormat("fr-FR").format(amount)} ${currency === "FCFA" ? "F" : currency}`;
}

export function PublicShowcase({ settings, passTypes }: PublicShowcaseProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPassId, setSelectedPassId] = useState<string>(passTypes[0]?.id ?? "");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [highlightStatus, setHighlightStatus] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<RetroPhoto | null>(null);
  const ticketRef = useRef<HTMLDivElement | null>(null);

  const selectedPass = passTypes.find((p) => p.id === selectedPassId) ?? passTypes[0] ?? null;

  const handleReserve = () => {
    if (!settings.sales_open) {
      setStatusMessage("Les réservations sont actuellement closes.");
      setHighlightStatus(true);
      return;
    }

    const cleanNumber = settings.whatsapp_number.replace(/[^\d]/g, "");
    if (!cleanNumber) {
      setStatusMessage("Le contact WhatsApp sera ajouté dès sa confirmation.");
      setHighlightStatus(true);
      return;
    }

    const passSuffix = selectedPass
      ? ` — Pass choisi : ${selectedPass.name} (${new Intl.NumberFormat("fr-FR").format(selectedPass.price_fcfa)} ${selectedPass.currency}).`
      : "";
    const text = encodeURIComponent(`${settings.whatsapp_message}${passSuffix}`);
    window.open(`https://wa.me/${cleanNumber}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const handleTicketPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!ticketRef.current) return;
    if (typeof window !== "undefined" && !window.matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)").matches) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    ticketRef.current.style.transform = `rotate(-8deg) rotateY(${x * 18 - 13}deg) rotateX(${5 - y * 12}deg)`;
  };

  const handleTicketPointerLeave = () => {
    if (ticketRef.current) {
      ticketRef.current.style.transform = "";
    }
  };

  return (
    <>
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>

      <header className="site-header" id="haut">
        <div className="header-inner">
          <a className="brand" href="#haut" aria-label="AEEMT-FSS, accueil">
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="brand-name">
              AEEMT<span>·</span>FSS<small>SOIRÉE D’INTÉGRATION</small>
            </span>
          </a>

          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-controls="menu-principal"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav id="menu-principal" className={`site-nav ${menuOpen ? "is-open" : ""}`} aria-label="Navigation principale">
            <a href="#accueil" onClick={() => setMenuOpen(false)}>Accueil</a>
            <a href="#esprit" onClick={() => setMenuOpen(false)}>L’esprit de la soirée</a>
            <a href="#passes" onClick={() => setMenuOpen(false)}>Les passes</a>
            <a href="#retro" onClick={() => setMenuOpen(false)}>Rétrospective</a>
            <a href="#contact" onClick={() => setMenuOpen(false)}>Informations</a>
          </nav>

          <a className="header-cta" href="#passes">
            Découvrir les passes
          </a>
        </div>
      </header>

      <main id="contenu">
        <section className="hero" id="accueil" aria-labelledby="hero-title">
          <div className="hero-eyebrow">
            <span className="eyebrow-line" /> LA RENCONTRE QUI NOUS RASSEMBLE <span className="eyebrow-line" />
          </div>
          <div className="hero-stage">
            <div className="hero-title-wrap">
              <p className="hero-pretitle">{settings.organization_name} · {settings.promotion_label}</p>
              <h1 id="hero-title" className="hero-title">
                SOIRÉE <span>D’INTÉGRATION</span>
              </h1>
            </div>
            <div className="hero-visual-wrap">
              <svg className="hero-orbit-ring" viewBox="0 0 500 500" aria-hidden="true">
                <defs>
                  <path
                    id="hero-circle-text-path"
                    d="M 250, 250 m -208, 0 a 208,208 0 1,1 416,0 a 208,208 0 1,1 -416,0"
                  />
                </defs>
                <circle cx="250" cy="250" r="228" fill="none" stroke="rgba(237, 132, 102, 0.22)" strokeWidth="1" />
                <text className="hero-orbit-text">
                  <textPath href="#hero-circle-text-path" startOffset="0%">
                    SOIRÉE D’INTÉGRATION 2026–2027 · AEEMT-FSS · UNE COMMUNAUTÉ · UNE FAMILLE ·&nbsp;
                  </textPath>
                </text>
              </svg>
              <img
                className="hero-people"
                src="/assets/hero-groupe.png"
                width={1144}
                height={1365}
                alt="Trois jeunes adultes souriants accueillent les participants"
                fetchPriority="high"
              />
            </div>
            <div className="hero-accent hero-accent-one" aria-hidden="true" />
            <div className="hero-accent hero-accent-two" aria-hidden="true" />
          </div>
          <div className="hero-bottom container">
            <div className="hero-intro">
              <span className="intro-rule" />
              <p>Une soirée pour se rencontrer, se retrouver et commencer ensemble une nouvelle histoire.</p>
            </div>
            <a className="pill-button" href="#esprit">
              Découvrir la soirée <span aria-hidden="true">↗</span>
            </a>
            <p className="hero-side-note">
              CONVIVIALITÉ <span>·</span> PARTAGE <span>·</span> RENCONTRE
            </p>
          </div>
          <p className="hero-scroll">
            FAITES DÉFILER <span aria-hidden="true">↓</span>
          </p>
        </section>

        <section className="spirit-strip" aria-label="Les temps forts">
          <div className="container spirit-strip-inner">
            <div>
              <span className="strip-icon" aria-hidden="true">✳</span>
              <span>De nouvelles rencontres</span>
            </div>
            <div>
              <span className="strip-icon" aria-hidden="true">✳</span>
              <span>Des retrouvailles</span>
            </div>
            <div>
              <span className="strip-icon" aria-hidden="true">✳</span>
              <span>Des souvenirs à partager</span>
            </div>
          </div>
        </section>

        <section className="story-section" id="esprit" aria-labelledby="story-title">
          <div className="container story-grid">
            <div className="story-copy">
              <p className="section-kicker">PLUS QU’UNE SOIRÉE</p>
              <h2 id="story-title">
                Le début de <em>notre</em> histoire.
              </h2>
              <p className="story-lead">
                Un moment pour faire connaissance, retrouver ses camarades et partager autrement avec celles et ceux qui font vivre notre communauté.
              </p>
              <p>
                La soirée d’intégration AEEMT-FSS 2026–2027 célèbre les liens qui se créent dès les premiers échanges et grandissent tout au long de l’année.
              </p>
              <a className="text-link" href="#passes">
                Vivre ce moment ensemble <span aria-hidden="true">↗</span>
              </a>
            </div>
            <figure className="story-photo">
              <img
                src="/assets/retro/groupe-mixte.jpg"
                width={1200}
                height={800}
                alt="Photo de groupe de l'édition précédente de la soirée d'intégration AEEMT-FSS"
                loading="lazy"
              />
              <figcaption>Une communauté. Une famille.</figcaption>
            </figure>
          </div>
        </section>

        <section className="passes-section" id="passes" aria-labelledby="passes-title">
          <div className="container passes-layout">
            <div className="passes-heading">
              <p className="section-kicker">VOTRE PLACE VOUS ATTEND</p>
              <h2 id="passes-title">
                Un pass pour <em>être de la fête.</em>
              </h2>
              <p>
                Les passes sont disponibles auprès de l’équipe d’organisation. Sélectionnez votre catégorie et réservez sur WhatsApp.
              </p>

              <div className="pass-details">
                <div>
                  <span>DATE &amp; HEURE</span>
                  <strong>{settings.event_date_label}</strong>
                </div>
                <div>
                  <span>LIEU</span>
                  <strong>{settings.event_location}</strong>
                </div>
                <div>
                  <span>TARIF</span>
                  <strong>
                    {selectedPass
                      ? `${new Intl.NumberFormat("fr-FR").format(selectedPass.price_fcfa)} ${selectedPass.currency}`
                      : settings.default_price_label}
                  </strong>
                </div>
              </div>

              {passTypes.length > 0 && (
                <div className="pass-grid" role="radiogroup" aria-label="Choisir une catégorie de pass">
                  {passTypes.map((pass) => {
                    const isSelected = selectedPass?.id === pass.id;
                    return (
                      <button
                        key={pass.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`pass-option ${isSelected ? "is-selected" : ""}`}
                        onClick={() => setSelectedPassId(pass.id)}
                      >
                        <span className="pass-option-name">{pass.name}</span>
                        <span className="pass-option-price">{formatPrice(pass.price_fcfa, pass.currency)}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="reservation-note">
                Paiement et confirmation directement avec l’organisateur sur WhatsApp. Le clic ne vaut pas paiement confirmé : votre ticket PDF avec QR code vous est envoyé après vérification du règlement.
              </p>

              <button
                className="pill-button pill-button-dark"
                type="button"
                id="reserve-button"
                disabled={!settings.sales_open}
                onClick={handleReserve}
              >
                {settings.sales_open ? "Réserver mon ticket sur WhatsApp" : "Réservations closes"}{" "}
                <span aria-hidden="true">↗</span>
              </button>

              {statusMessage && (
                <p className={`availability-note ${highlightStatus ? "is-highlighted" : ""}`} role="status">
                  {statusMessage}
                </p>
              )}

              <p className="infos-line">
                Infos line :{" "}
                <strong>
                  {settings.secondary_contact ? `${settings.secondary_contact} · ` : ""}
                  {settings.whatsapp_number
                    ? settings.whatsapp_number.replace(/^228/, "").replace(/(\d{2})(?=\d)/g, "$1 ").trim()
                    : "À confirmer"}
                </strong>
              </p>
            </div>

            <div
              className="ticket-scene"
              aria-label="Aperçu graphique du ticket"
              onPointerMove={handleTicketPointerMove}
              onPointerLeave={handleTicketPointerLeave}
            >
              <div className="ticket-orbit ticket-orbit-one" aria-hidden="true" />
              <div className="ticket-orbit ticket-orbit-two" aria-hidden="true" />
              <div className="ticket-card" ref={ticketRef}>
                <div className="ticket-top">
                  <span>
                    AEEMT <b>·</b> FSS
                  </span>
                  <span>2026 / 2027</span>
                </div>
                <div className="ticket-body">
                  <span className="ticket-small">LE GRAND RENDEZ-VOUS APPROCHE</span>
                  <strong>
                    SOIRÉE
                    <br />
                    D’INTÉGRATION
                  </strong>
                  <span className="ticket-line" />
                  <span className="ticket-tagline">
                    {selectedPass
                      ? `${selectedPass.name.toUpperCase()} · ${new Intl.NumberFormat("fr-FR").format(selectedPass.price_fcfa)} ${selectedPass.currency}`
                      : "UNE COMMUNAUTÉ, UNE FAMILLE"}
                  </span>
                </div>
                <div className="ticket-bottom">
                  <span>{settings.event_date_label.toUpperCase()}</span>
                  <span className="ticket-dots" aria-hidden="true">● ● ●</span>
                  <span>AEEMT-FSS</span>
                </div>
              </div>
              <span className="ticket-caption">APERÇU DU PASS · TICKET PDF OFFICIEL ENVOYÉ APRÈS CONFIRMATION</span>
            </div>
          </div>
        </section>

        {/* ================= RÉTROSPECTIVE DE L'ÉDITION PRÉCÉDENTE ================= */}
        <section className="retro-section" id="retro" aria-labelledby="retro-title">
          <div className="container">
            <div className="retro-header">
              <div>
                <p className="section-kicker">RÉTROSPECTIVE · ÉDITION PRÉCÉDENTE</p>
                <h2 id="retro-title">
                  Les plus beaux souvenirs <em>en images.</em>
                </h2>
              </div>
              <p className="retro-intro">
                Retour en quelques instants sur la chaleur, les sourires et l’énergie de la dernière soirée d’intégration AEEMT-FSS. Cette année encore, écrivons la suite ensemble.
              </p>
            </div>

            <div className="retro-grid">
              {RETRO_GALLERY.map((photo) => (
                <button
                  key={photo.src}
                  type="button"
                  className={`retro-card ${photo.featured ? "retro-card-featured" : ""}`}
                  onClick={() => setLightboxPhoto(photo)}
                  aria-label={`Agrandir : ${photo.caption}`}
                >
                  <img src={photo.src} alt={photo.alt} loading="lazy" />
                  <span className="retro-caption">{photo.caption}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="closing-section" id="contact" aria-labelledby="closing-title">
          <img
            src="/assets/retro/groupe-soeurs.jpg"
            width={1200}
            height={800}
            alt="Participantes souriantes réunies lors de la précédente soirée d'intégration AEEMT-FSS"
            loading="lazy"
          />
          <div className="closing-overlay" />
          <div className="container closing-content">
            <p className="section-kicker">ON SE RETROUVE BIENTÔT</p>
            <h2 id="closing-title">
              Cette soirée ne sera pas la même <em>sans vous.</em>
            </h2>
            <p>{settings.tagline}.</p>
            <a className="pill-button pill-button-light" href="#passes">
              Découvrir les passes <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      </main>

      {lightboxPhoto && (
        <div
          className="retro-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.caption}
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="retro-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="retro-lightbox-close"
              aria-label="Fermer l'aperçu"
              onClick={() => setLightboxPhoto(null)}
            >
              ✕
            </button>
            <img src={lightboxPhoto.src} alt={lightboxPhoto.alt} />
            <p>{lightboxPhoto.caption}</p>
          </div>
        </div>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            AEEMT<span className="footer-dot">·</span>FSS <small>2026–2027</small>
          </span>
          <p>Une histoire à écrire ensemble.</p>
          <div className="footer-links">
            <a href="#haut">Retour en haut ↑</a>
          </div>
        </div>
        <div className="container footer-credit">
          Direction visuelle adaptée de{" "}
          <a href="https://html.design/download/dance-learning-class-website-template/" target="_blank" rel="noopener noreferrer">
            Profusion par HTML Design
          </a>
          , distribué par{" "}
          <a href="https://themewagon.com/themes/profusion/" target="_blank" rel="noopener noreferrer">
            ThemeWagon
          </a>
          . Photographies issues de l’édition précédente AEEMT-FSS.
        </div>
      </footer>
    </>
  );
}
