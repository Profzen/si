"use client";

import { useState, useRef } from "react";
import type { EventSettings, PassType } from "@/lib/event-data";

interface PublicShowcaseProps {
  settings: EventSettings;
  passTypes: PassType[];
}

function formatPrice(amount: number, currency: string) {
  return `${new Intl.NumberFormat("fr-FR").format(amount)} ${currency === "FCFA" ? "F" : currency}`;
}

export function PublicShowcase({ settings, passTypes }: PublicShowcaseProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPassId, setSelectedPassId] = useState<string>(passTypes[0]?.id ?? "");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [highlightStatus, setHighlightStatus] = useState(false);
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
                SOIRÉE
                <br />
                <span>D’INTÉGRATION</span>
              </h1>
            </div>
            <img
              className="hero-people"
              src="/assets/hero-groupe.png"
              width={1144}
              height={1365}
              alt="Trois jeunes adultes noirs souriants accueillent les participants"
              fetchPriority="high"
            />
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
                src="/assets/communaute.png"
                width={1536}
                height={1024}
                alt="De jeunes étudiants noirs échangent dans une cour en fin de journée"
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
                {settings.sales_open
                  ? selectedPass
                    ? `Réserver (${selectedPass.name}) sur WhatsApp`
                    : "Réserver sur WhatsApp"
                  : "Réservations closes"}{" "}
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

        <section className="closing-section" id="contact" aria-labelledby="closing-title">
          <img
            src="/assets/soiree-jeunes.png"
            width={1792}
            height={1024}
            alt="De jeunes étudiants noirs profitent ensemble d’une soirée conviviale"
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
          . Visuels de démonstration générés pour ce projet.
        </div>
      </footer>
    </>
  );
}
