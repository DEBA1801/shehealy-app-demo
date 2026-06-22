import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isLegalContentApproved } from '@/src/shared/lib/legalContent';

export type LegalDocument = {
  title: string;
  summary: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
  }>;
};

export default function LegalDocumentPage({
  document,
}: {
  document: LegalDocument;
}) {
  if (!isLegalContentApproved(process.env)) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#fffdfd,#f7f1fb)] px-6 py-16 text-shehealy-ink">
      <article className="mx-auto max-w-3xl rounded-[2rem] border border-white/80 bg-white/85 p-7 shadow-[0_24px_70px_rgba(70,50,90,0.08)] sm:p-12">
        <Link className="text-sm font-semibold text-shehealy-lilac-500" href="/">
          Back to SheHealy
        </Link>
        <p className="mt-10 text-xs font-bold uppercase tracking-[0.16em] text-shehealy-lilac-500">
          Draft for founder and legal review
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
          {document.title}
        </h1>
        <p className="mt-5 text-base leading-8 text-shehealy-muted">{document.summary}</p>
        <p className="mt-3 text-sm text-shehealy-muted">Last updated: June 22, 2026</p>

        <div className="mt-10 space-y-9">
          {document.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-display text-2xl font-semibold">{section.heading}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-shehealy-muted sm:text-base">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
