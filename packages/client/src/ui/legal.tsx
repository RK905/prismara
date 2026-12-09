/** The legal pages, served as plain HTML from public/legal. */
export const LEGAL = {
  terms: "/legal/terms.html",
  privacy: "/legal/privacy.html",
  refunds: "/legal/refunds.html",
  contact: "/legal/contact.html",
};

/** A link that opens in a new tab, so the game (and any half-filled form) stays where it is. */
export function LegalLink({ to, children }: { to: keyof typeof LEGAL; children: string }) {
  return (
    <a href={LEGAL[to]} target="_blank" rel="noopener">
      {children}
    </a>
  );
}

/** Terms · Privacy · Refunds · Contact, for the foot of the login and lobby screens. */
export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav className={`legal-links ${className}`} aria-label="Legal">
      <LegalLink to="terms">Terms</LegalLink>
      <LegalLink to="privacy">Privacy</LegalLink>
      <LegalLink to="refunds">Refunds</LegalLink>
      <LegalLink to="contact">Contact</LegalLink>
    </nav>
  );
}
