import Link from 'next/link';

export default function Home() {
  return (
    <main className="page-shell">
      <section className="hero-card">
        <p className="eyebrow">SheHealy</p>
        <h1>Emotional check-in with a Saheli handoff</h1>
        <p className="body-copy">
          Start the guided assessment, save the responses to Supabase, and then
          continue directly into a full AI support chat that can suggest self-help
          or encourage professional care when the conversation sounds more serious.
        </p>
        <div className="hero-actions">
          <Link className="primary-link" href="/saheli-session">
            Start Saheli session
          </Link>
          <p className="helper-copy">
            Begin with a guided emotional check-in, then continue naturally into
            the live Saheli chat once the session is complete.
          </p>
        </div>
      </section>
    </main>
  );
}
