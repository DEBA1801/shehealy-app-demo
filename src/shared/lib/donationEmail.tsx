import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import { render } from '@react-email/render';
import { Resend } from 'resend';

type DonationReceiptEmailProps = {
  amount: number;
  currency: string;
  frequency: string;
  name: string;
};

function DonationReceiptEmail({
  amount,
  currency,
  frequency,
  name,
}: DonationReceiptEmailProps) {
  const formattedAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
  }).format(amount);

  return (
    <Html>
      <Head />
      <Preview>Thank you for supporting SheHealy</Preview>
      <Body style={{ backgroundColor: '#faf8fc', color: '#2a203c', fontFamily: 'sans-serif' }}>
        <Container
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #eee3ff',
            borderRadius: '20px',
            margin: '32px auto',
            maxWidth: '560px',
            padding: '36px',
          }}
        >
          <Text style={{ color: '#8a62cf', fontWeight: 700 }}>SheHealy</Text>
          <Heading style={{ fontSize: '26px' }}>Thank you for your support</Heading>
          <Text>Dear {name},</Text>
          <Text>We have received your generous contribution.</Text>
          <Section
            style={{
              backgroundColor: '#f7f2ff',
              borderRadius: '12px',
              margin: '20px 0',
              padding: '14px 18px',
            }}
          >
            <Text style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
              {formattedAmount} · {frequency === 'monthly' ? 'monthly contribution' : 'gift'}
            </Text>
          </Section>
          <Text>
            Your contribution supports access to women-focused care, community outreach,
            and the responsible operation of SheHealy services.
          </Text>
          <Text style={{ color: '#6a6279', fontSize: '13px', marginTop: '28px' }}>
            This receipt confirms that payment was recorded. Tax treatment, if applicable,
            is determined by the documentation issued separately by SheHealy.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export async function sendDonationReceipt(params: {
  amount: number;
  currency: string;
  email: string;
  frequency: string;
  name: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM_ADDRESS?.trim();

  if (!apiKey || !from) {
    console.warn('Donation receipt email skipped because Resend is not configured.');
    return;
  }

  const html = await render(<DonationReceiptEmail {...params} />);
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: params.email,
    subject: 'Thank you for supporting SheHealy',
    html,
    replyTo: process.env.EMAIL_REPLY_TO_ADDRESS?.trim() || undefined,
  });

  if (error) {
    throw new Error(error.message || 'Failed to send donation receipt.');
  }
}
