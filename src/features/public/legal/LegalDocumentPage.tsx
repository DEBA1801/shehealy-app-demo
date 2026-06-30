import { notFound } from 'next/navigation';

import {
  MinimalFooter,
  PublicSiteHeader,
  publicMarketingNavLinks,
} from '@/src/features/public/homepage';
import { isLegalContentApproved } from '@/src/shared/lib/legalContent';

export type LegalDocument = {
  title: string;
  summary: string;
  effectiveDate?: string;
  isPublished?: boolean;
  sections: Array<{
    heading: string;
    paragraphs?: string[];
    blocks?: LegalDocumentBlock[];
  }>;
};

type LegalDocumentBlock =
  | {
      type: 'paragraph';
      text: string;
    }
  | {
      type: 'list';
      items: string[];
    }
  | {
      type: 'table';
      headers: string[];
      rows: string[][];
    }
  | {
      type: 'callout';
      title: string;
      items: string[];
    };

function renderBlock(block: LegalDocumentBlock) {
  if (block.type === 'paragraph') {
    return <p>{block.text}</p>;
  }

  if (block.type === 'list') {
    return (
      <ul className="list-disc space-y-2 pl-5 text-shehealy-muted">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }

  if (block.type === 'table') {
    return (
      <div className="overflow-x-auto rounded-2xl border border-shehealy-line-soft bg-white/55">
        <table className="min-w-full divide-y divide-shehealy-line-soft text-left text-sm">
          <thead className="bg-shehealy-lilac-50/80 text-shehealy-ink">
            <tr>
              {block.headers.map((header, headerIndex) => (
                <th
                  key={`${headerIndex}-${header}`}
                  scope="col"
                  className="px-4 py-3 font-semibold"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-shehealy-line-soft">
            {block.rows.map((row, rowIndex) => (
              <tr key={`${rowIndex}-${row.join('|')}`}>
                {row.map((cell, cellIndex) => (
                  <td key={`${cellIndex}-${cell}`} className="px-4 py-3 align-top">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="rounded-[1.25rem] border border-shehealy-lilac-200 bg-shehealy-lilac-50/70 p-5">
      <p className="font-semibold text-shehealy-ink">{block.title}</p>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default function LegalDocumentPage({
  document,
}: {
  document: LegalDocument;
}) {
  if (!document.isPublished && !isLegalContentApproved(process.env)) {
    notFound();
  }

  return (
    <main className="overflow-x-hidden text-shehealy-ink">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.9),transparent_24%),radial-gradient(circle_at_80%_12%,rgba(223,204,255,0.7),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#faf3fb_52%,#f3e8f7_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.24)_40%,rgba(255,255,255,0)_100%)] opacity-70" />

        <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-16 pt-6 sm:px-8 lg:px-10">
          <PublicSiteHeader
            navLinks={
              publicMarketingNavLinks as unknown as {
                label: string;
                href: string;
              }[]
            }
          />

          <article className="mx-auto w-full max-w-6xl">
            <div className="max-w-4xl">
              <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
                {document.title}
              </h1>
              <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
                {document.summary}
              </p>
              <p className="mt-4 text-sm font-semibold text-shehealy-lilac-500">
                Effective: {document.effectiveDate ?? 'June 22, 2026'}
              </p>
            </div>

            <div className="mt-12 divide-y divide-shehealy-line rounded-[1.5rem] border border-white/70 bg-white/68 shadow-[0_20px_60px_rgba(109,87,146,0.08)] backdrop-blur-xl">
              {document.sections.map((section) => (
                <section key={section.heading} className="px-5 py-7 sm:px-8 sm:py-9">
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-shehealy-ink">
                    {section.heading}
                  </h2>
                  <div className="mt-4 space-y-4 text-sm leading-7 text-shehealy-muted sm:text-base sm:leading-8">
                    {section.paragraphs?.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {section.blocks?.map((block, blockIndex) => (
                      <div key={`${blockIndex}-${block.type}`}>{renderBlock(block)}</div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </article>
        </div>
      </section>

      <MinimalFooter />
    </main>
  );
}
