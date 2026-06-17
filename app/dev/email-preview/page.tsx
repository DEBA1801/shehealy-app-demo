import { render } from '@react-email/render';
import { notFound } from 'next/navigation';

import {
  emailTemplatePreviewExamples,
  renderEmailTemplate,
} from '@/src/shared/lib/notifications';

export default async function EmailPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  const previews = await Promise.all(
    emailTemplatePreviewExamples.map(async (example) => {
      const rendered = renderEmailTemplate(example.templateKey, example.payload);
      const html = await render(rendered.reactNode);

      return {
        templateKey: example.templateKey,
        recipientRole: example.recipientRole,
        subject: rendered.subject,
        html,
      };
    })
  );

  return (
    <main
      style={{
        background:
          'linear-gradient(180deg, #fffdfd 0%, #f7f2ff 48%, #fcf9ff 100%)',
        minHeight: '100vh',
        padding: '32px 20px 72px',
      }}
    >
      <div style={{ margin: '0 auto', maxWidth: '1040px' }}>
        <h1 style={{ color: '#31293f', fontSize: '36px', margin: '0 0 12px' }}>
          Email Template Preview
        </h1>
        <p style={{ color: '#6a6279', margin: '0 0 28px' }}>
          Preview the transactional email templates used by the SheHealy notification system.
        </p>

        <div
          style={{
            display: 'grid',
            gap: '20px',
          }}
        >
          {previews.map((preview) => (
            <section
              key={preview.templateKey}
            style={{
                background: '#ffffff',
                border: '1px solid #eee4ff',
                borderRadius: '22px',
                overflow: 'hidden',
                boxShadow: '0 18px 44px rgba(49, 41, 63, 0.08)',
              }}
            >
              <div
                style={{
                  borderBottom: '1px solid #eee4ff',
                  background: '#f7f2ff',
                  padding: '18px 20px',
                }}
              >
                <p style={{ color: '#ae87ef', fontSize: '12px', fontWeight: 700, margin: '0 0 6px', textTransform: 'uppercase' }}>
                  {preview.recipientRole}
                </p>
                <h2 style={{ color: '#31293f', fontSize: '20px', margin: '0 0 6px' }}>
                  {preview.templateKey}
                </h2>
                <p style={{ color: '#6a6279', margin: 0 }}>
                  Subject: {preview.subject}
                </p>
              </div>
              <div
                style={{ background: '#ffffff' }}
                dangerouslySetInnerHTML={{ __html: preview.html }}
              />
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
