import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from '@react-email/components';
import type { ReactElement, ReactNode } from 'react';

import type {
  EmailNotificationPayloadMap,
  EmailTemplateKey,
  RenderedEmailTemplate,
} from '@/src/shared/lib/notifications/types';

const notificationDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});

function formatNotificationDateTime(value: string | null | undefined): string {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return `${notificationDateTimeFormatter.format(date)} IST`;
}

type EmailLayoutProps = {
  preview: string;
  eyebrow: string;
  heading: string;
  intro: string;
  children: ReactNode;
  ctaLabel?: string;
  ctaHref?: string | null;
  footerMessage?: string;
  variant?: 'default' | 'admin';
};

type DetailRowProps = {
  label: string;
  value: string;
};

function EmailLayout({
  preview,
  eyebrow,
  heading,
  intro,
  children,
  ctaLabel,
  ctaHref,
  footerMessage,
  variant = 'default',
}: EmailLayoutProps): ReactElement {
  const isAdmin = variant === 'admin';

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={bodyStyle}>
        <Section style={canvasStyle}>
          <Row>
            <Column style={canvasCellStyle}>
              <Container style={isAdmin ? { ...containerStyle, ...adminContainerStyle } : containerStyle}>
                <Section style={isAdmin ? { ...heroStyle, ...adminHeroStyle } : heroStyle}>
                  <Row>
                    <Column style={isAdmin ? adminHeroContentStyle : heroContentStyle}>
                      <Text style={isAdmin ? { ...brandStyle, ...adminBrandStyle } : brandStyle}>SheHealy</Text>
                      <Text style={isAdmin ? { ...eyebrowStyle, ...adminEyebrowStyle } : eyebrowStyle}>{eyebrow}</Text>
                      <Heading style={isAdmin ? { ...headingStyle, ...adminHeadingStyle } : headingStyle}>{heading}</Heading>
                      <Text style={isAdmin ? { ...introStyle, ...adminIntroStyle } : introStyle}>{intro}</Text>
                      {ctaHref && ctaLabel ? (
                        <Section style={heroCtaSectionStyle}>
                          <Button href={ctaHref} style={isAdmin ? { ...buttonStyle, ...adminButtonStyle } : buttonStyle}>
                            {ctaLabel}
                          </Button>
                        </Section>
                      ) : null}
                    </Column>
                  </Row>
                </Section>

                <Section style={contentStyle}>
                  <Row>
                    <Column style={contentCellStyle}>{children}</Column>
                  </Row>
                </Section>

                <Hr style={dividerStyle} />

                <Section style={footerSectionStyle}>
                  <Row>
                    <Column style={footerCellStyle}>
                      <Text style={footerHeadingStyle}>Why you received this</Text>
                      <Text style={footerTextStyle}>
                        {footerMessage ??
                          'This is a transactional SheHealy email sent because of account, consultation, or case activity that needs your attention.'}
                      </Text>
                      {!footerMessage ? (
                        <Text style={footerTextStyle}>
                          If you were not expecting this email, please review your account
                          activity or contact the SheHealy team before taking further action.
                        </Text>
                      ) : null}
                    </Column>
                  </Row>
                </Section>
              </Container>
            </Column>
          </Row>
        </Section>
      </Body>
    </Html>
  );
}

function paragraph(text: string): ReactElement {
  return <Text style={paragraphStyle}>{text}</Text>;
}

function card(
  title: string,
  children: ReactElement | ReactElement[],
  tone: 'default' | 'soft' | 'alert' = 'default'
): ReactElement {
  const toneStyle =
    tone === 'alert'
      ? cardAlertStyle
      : tone === 'soft'
        ? cardSoftStyle
        : cardDefaultStyle;

  return (
    <Section style={{ ...cardBaseStyle, ...toneStyle }}>
      <Row>
        <Column style={cardContentStyle}>
          <Text style={cardTitleStyle}>{title}</Text>
          {children}
        </Column>
      </Row>
    </Section>
  );
}

function detailRow({ label, value }: DetailRowProps): ReactElement {
  return (
    <Section style={detailRowStyle}>
      <Row>
        <Column style={detailRowContentStyle}>
          <Text style={detailLabelStyle}>{label}</Text>
          <Text style={detailValueStyle}>{value}</Text>
        </Column>
      </Row>
    </Section>
  );
}

function detailList(rows: DetailRowProps[]): ReactElement {
  return (
    <Section>
      {rows.map((row) => (
        <Section key={`${row.label}-${row.value}`} style={detailRowWrapperStyle}>
          {detailRow(row)}
        </Section>
      ))}
    </Section>
  );
}

function bulletList(items: string[]): ReactElement {
  return (
    <Section>
      {items.map((item) => (
        <Section key={item} style={bulletRowStyle}>
          <Text style={bulletDotStyle}>•</Text>
          <Text style={bulletTextStyle}>{item}</Text>
        </Section>
      ))}
    </Section>
  );
}

function actionReminder(text: string, tone: 'dark' | 'soft' = 'dark'): ReactElement {
  const isSoft = tone === 'soft';

  return (
    <Section
      style={
        isSoft
          ? { ...actionReminderStyle, ...actionReminderSoftStyle }
          : actionReminderStyle
      }
    >
      <Row>
        <Column style={actionReminderContentStyle}>
          <Text
            style={
              isSoft
                ? { ...actionReminderLabelStyle, ...actionReminderSoftLabelStyle }
                : actionReminderLabelStyle
            }
          >
            Next step
          </Text>
          <Text
            style={
              isSoft
                ? { ...actionReminderTextStyle, ...actionReminderSoftTextStyle }
                : actionReminderTextStyle
            }
          >
            {text}
          </Text>
        </Column>
      </Row>
    </Section>
  );
}

function formatConsultationSummary(payload: {
  healer_name: string;
  starts_at: string;
  consultation_mode: string;
}): string {
  return `${payload.healer_name} • ${formatNotificationDateTime(payload.starts_at)} • ${payload.consultation_mode}`;
}

function formatAppointmentStatusLabel(
  status: EmailNotificationPayloadMap['appointment_status_changed']['status']
): string {
  switch (status) {
    case 'confirmed':
      return 'confirmed';
    case 'cancelled':
      return 'cancelled';
    case 'no_show':
      return 'marked as no-show';
    default:
      return status;
  }
}

function formatReminderWindowLabel(window: '24h' | '1h'): string {
  return window === '24h' ? 'tomorrow' : 'in about an hour';
}

function formatRefundAmount(amountSubunits: number, currency: string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Math.max(0, amountSubunits) / 100);
}

function formatNotificationDate(value: string | null | undefined): string {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function formatMedicationSummaryItem(item: {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
}): string {
  const parts = [
    item.medicine.trim() || 'Medicine not specified',
    item.dosage.trim() ? `Dosage: ${item.dosage.trim()}` : null,
    item.frequency.trim() ? `Frequency: ${item.frequency.trim()}` : null,
    item.duration.trim() ? `Duration: ${item.duration.trim()}` : null,
  ].filter((segment): segment is string => Boolean(segment));

  return parts.join(' | ');
}

function renderTemplateNode<TTemplateKey extends EmailTemplateKey>(
  templateKey: TTemplateKey,
  payload: EmailNotificationPayloadMap[TTemplateKey]
): RenderedEmailTemplate<TTemplateKey> {
  switch (templateKey) {
    case 'healer_review_submitted': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_review_submitted'];

      return {
        templateKey,
        subject: 'Your SheHealy healer profile is now under review',
        textFallback: `Hi ${typedPayload.healer_name}, your SheHealy healer profile was submitted and is now under review. Open your dashboard at ${typedPayload.healer_dashboard_url} to track progress.`,
        reactNode: (
          <EmailLayout
            preview="Your healer profile is now under review."
            eyebrow="Healer onboarding"
            heading="Your profile is now under review"
            intro={`Hi ${typedPayload.healer_name}, your healer onboarding details were received successfully and are now waiting for admin review.`}
            ctaLabel="Open healer dashboard"
            ctaHref={typedPayload.healer_dashboard_url}
          >
            {card(
              'What happens next',
              bulletList([
                'The SheHealy admin team will review your profile details, credentials, and directory readiness.',
                'If anything needs to be updated, you will receive a follow-up email with the requested changes.',
                'Once approved, you can continue working from the healer portal immediately.',
              ]),
              'soft'
            )}
            {actionReminder(
              'Keep your dashboard handy in case the review team requests any updates to your profile.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_review_approved': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_review_approved'];

      return {
        templateKey,
        subject: 'Your SheHealy healer profile has been approved',
        textFallback: `Hi ${typedPayload.healer_name}, your SheHealy healer profile has been approved. Open your dashboard at ${typedPayload.healer_dashboard_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your healer profile has been approved."
            eyebrow="Healer onboarding"
            heading="Your profile has been approved"
            intro={`Hi ${typedPayload.healer_name}, your SheHealy healer profile has been approved and your account is ready for the next step.`}
            ctaLabel="Open healer dashboard"
            ctaHref={typedPayload.healer_dashboard_url}
          >
            {card(
              'You can now',
              bulletList([
                'Sign in to the healer portal and review your dashboard.',
                'Manage your consultation workflow and healie activity.',
                'Complete any remaining operational setup from your account.',
              ]),
              'soft'
            )}
            {actionReminder(
              'Open the healer dashboard to confirm your details and begin using your SheHealy account.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_profile_reminder': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_profile_reminder'];

      return {
        templateKey,
        subject: 'A few healer profile details still need your attention',
        textFallback: `Hi ${typedPayload.healer_name}, the SheHealy admin team requested a quick profile update before approval can move forward. Note: ${typedPayload.reminder_message}. Update your profile here: ${typedPayload.healer_onboarding_url}.`,
        reactNode: (
          <EmailLayout
            preview="A few healer profile details still need your attention."
            eyebrow="Healer onboarding"
            heading="A quick profile update is needed"
            intro={`Hi ${typedPayload.healer_name}, the admin team noticed a few details still need attention before your profile can move forward for approval.`}
            ctaLabel="Update healer profile"
            ctaHref={typedPayload.healer_onboarding_url}
          >
            {card('Admin reminder', paragraph(typedPayload.reminder_message), 'soft')}
            {card(
              'What to do next',
              bulletList([
                'Open your onboarding profile and review the requested details carefully.',
                'Update any missing or incorrect information that could block approval.',
                'Save your profile changes so the admin team can review the updated record.',
              ])
            )}
            {actionReminder(
              'Once the missing details are fixed, your profile can move ahead for approval.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_review_changes_requested': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['healer_review_changes_requested'];

      return {
        templateKey,
        subject: 'Changes were requested for your SheHealy healer profile',
        textFallback: `Hi ${typedPayload.healer_name}, the SheHealy admin team requested changes to your healer profile. Note: ${typedPayload.reason}. Update your profile here: ${typedPayload.healer_onboarding_url}.`,
        reactNode: (
          <EmailLayout
            preview="The admin team requested changes to your healer profile."
            eyebrow="Healer onboarding"
            heading="Changes are needed before approval"
            intro={`Hi ${typedPayload.healer_name}, the admin team reviewed your profile and requested a few updates before approval can move forward.`}
            ctaLabel="Update healer profile"
            ctaHref={typedPayload.healer_onboarding_url}
          >
            {card('Admin review note', paragraph(typedPayload.reason), 'alert')}
            {card(
              'What to do next',
              bulletList([
                'Review the admin note and update the requested profile details.',
                'Double-check your credentials, onboarding information, and any incomplete fields.',
                'Save and resubmit your profile once the requested changes are complete.',
              ])
            )}
            {actionReminder(
              'Open your healer profile to make the requested updates and submit it again for review.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_access_restored': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_access_restored'];

      return {
        templateKey,
        subject: 'Your SheHealy healer access has been restored',
        textFallback: `Hi ${typedPayload.healer_name}, your SheHealy healer access has been restored. Open your dashboard at ${typedPayload.healer_dashboard_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your healer access has been restored."
            eyebrow="Healer account"
            heading="Your access has been restored"
            intro={`Hi ${typedPayload.healer_name}, your healer access has been restored and you can return to the SheHealy healer portal.`}
            ctaLabel="Open healer dashboard"
            ctaHref={typedPayload.healer_dashboard_url}
          >
            {card(
              'Before you continue',
              bulletList([
                'Sign in and confirm your account details look correct.',
                'Review any outstanding consultations, follow-ups, or portal actions.',
                'Reach out to the admin team if anything still seems restricted.',
              ]),
              'soft'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_access_terminated': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_access_terminated'];

      return {
        templateKey,
        subject: 'Your SheHealy healer access has been disabled',
        textFallback: `Hi ${typedPayload.healer_name}, your SheHealy healer access has been disabled. Reason: ${typedPayload.reason}.`,
        reactNode: (
          <EmailLayout
            preview="Your healer access has been disabled."
            eyebrow="Healer account"
            heading="Your access has been disabled"
            intro={`Hi ${typedPayload.healer_name}, your SheHealy healer access has been disabled by the admin team.`}
          >
            {card('Admin reason', paragraph(typedPayload.reason), 'alert')}
            {paragraph(
              'If you believe this was unexpected or need clarification, please reply using your normal SheHealy support channel so the team can review your case.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_payout_processed': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_payout_processed'];
      const payoutAmount = formatRefundAmount(
        typedPayload.healer_payout_subunits,
        typedPayload.currency
      );
      const payoutWindow =
        typedPayload.period_from || typedPayload.period_to
          ? `${formatNotificationDate(typedPayload.period_from)} to ${formatNotificationDate(typedPayload.period_to)}`
          : 'Custom payout period';

      return {
        templateKey,
        subject: 'Your SheHealy payout has been processed',
        textFallback: `Hi ${typedPayload.healer_name}, your payout ${typedPayload.payout_id} has been processed for ${payoutAmount}. Transfer reference: ${typedPayload.transfer_reference}. Paid at ${formatNotificationDateTime(typedPayload.paid_at)}. Review the details in your earnings page: ${typedPayload.healer_earnings_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your payout has been processed."
            eyebrow="Healer payments"
            heading="Your payout has been processed"
            intro={`Hi ${typedPayload.healer_name}, the SheHealy admin team has completed your payout and shared the transfer details below.`}
            ctaLabel="Open earnings"
            ctaHref={typedPayload.healer_earnings_url}
          >
            {card(
              'Payout details',
              detailList([
                { label: 'Payout ID', value: typedPayload.payout_id },
                { label: 'Amount paid', value: payoutAmount },
                {
                  label: 'Processed at',
                  value: formatNotificationDateTime(typedPayload.paid_at),
                },
                {
                  label: 'Transfer reference / UTR',
                  value: typedPayload.transfer_reference,
                },
                {
                  label: 'Consultations included',
                  value: String(typedPayload.payment_count),
                },
                { label: 'Covered period', value: payoutWindow },
              ]),
              'soft'
            )}
            {actionReminder(
              'Check your bank account and compare the transfer reference with your earnings page for reconciliation.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_review_required': {
      const typedPayload = payload as EmailNotificationPayloadMap['healer_review_required'];

      return {
        templateKey,
        subject: 'Healer review required in the SheHealy admin portal',
        textFallback: `${typedPayload.healer_name} (${typedPayload.healer_email ?? 'no email on file'}) is waiting for review. Open the case at ${typedPayload.admin_healer_url}.`,
        reactNode: (
          <EmailLayout
            preview="A healer profile is waiting for admin review."
            eyebrow="Admin queue"
            heading="Healer review required"
            intro="A healer profile has been submitted and is now waiting for admin review in the SheHealy admin portal."
            ctaLabel="Open healer case"
            ctaHref={typedPayload.admin_healer_url}
          >
            {card(
              'Healer details',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                {
                  label: 'Email on file',
                  value: typedPayload.healer_email ?? 'No email on file',
                },
              ]),
              'soft'
            )}
            {actionReminder(
              'Open the healer case to review the profile, complete the verification decision, and keep the onboarding queue moving.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_requested': {
      const typedPayload = payload as EmailNotificationPayloadMap['appointment_requested'];

      return {
        templateKey,
        subject: 'Your SheHealy consultation request has been submitted',
        textFallback: `Hi ${typedPayload.healie_name}, your consultation request has been submitted. ${formatConsultationSummary(typedPayload)}. View details at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your consultation request has been submitted."
            eyebrow="Healie consultation"
            heading="Your consultation request is in"
            intro={`Hi ${typedPayload.healie_name}, your consultation request has been submitted successfully and is now reflected in your SheHealy account.`}
            ctaLabel="View consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation details',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {card(
              'What to expect',
              bulletList([
                'Your consultation status will update in the portal if it is confirmed, changed, or cancelled.',
                'You can return to the consultation page anytime to review the latest status.',
                'If your healer shares consultation notes later, SheHealy will notify you again.',
              ])
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_appointment_requested': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['healer_appointment_requested'];

      return {
        templateKey,
        subject: 'A new consultation request was booked with you on SheHealy',
        textFallback: `Hi ${typedPayload.healer_name}, ${typedPayload.healie_name} booked a consultation with you. ${typedPayload.healie_name} • ${formatNotificationDateTime(typedPayload.starts_at)} • ${typedPayload.consultation_mode}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="A new consultation request was booked with you."
            eyebrow="Healer consultation"
            heading="A new consultation request was booked"
            intro={`Hi ${typedPayload.healer_name}, ${typedPayload.healie_name} has booked a consultation with you in SheHealy.`}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation details',
              detailList([
                { label: 'Healie', value: typedPayload.healie_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {card(
              'What to do next',
              bulletList([
                'Review the consultation details from your healer workspace.',
                'Keep an eye on any follow-up status changes before the consultation starts.',
                'Return to the consultation record later to document notes and care guidance.',
              ])
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_status_changed': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['appointment_status_changed'];
      const statusLabel = formatAppointmentStatusLabel(typedPayload.status);

      return {
        templateKey,
        subject: `Your SheHealy consultation was ${statusLabel}`,
        textFallback: `Hi ${typedPayload.healie_name}, your consultation with ${typedPayload.healer_name} was ${statusLabel}. View it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your consultation was ${statusLabel}.`}
            eyebrow="Healie consultation"
            heading={`Your consultation was ${statusLabel}`}
            intro={`Hi ${typedPayload.healie_name}, there has been an update to your consultation with ${typedPayload.healer_name}.`}
            ctaLabel="View consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Updated consultation details',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
                { label: 'Current status', value: statusLabel },
              ]),
              typedPayload.status === 'cancelled' || typedPayload.status === 'no_show'
                ? 'alert'
                : 'soft'
            )}
            {actionReminder(
              typedPayload.status === 'confirmed'
                ? 'Keep this consultation on your schedule and return to the portal if you need the latest details.'
                : 'Open the consultation page to review the latest status and any follow-up actions available to you.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healer_appointment_status_changed': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['healer_appointment_status_changed'];
      const statusLabel = formatAppointmentStatusLabel(typedPayload.status);

      return {
        templateKey,
        subject: `A SheHealy consultation with ${typedPayload.healie_name} was ${statusLabel}`,
        textFallback: `Hi ${typedPayload.healer_name}, your consultation with ${typedPayload.healie_name} was ${statusLabel}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your consultation with ${typedPayload.healie_name} was ${statusLabel}.`}
            eyebrow="Healer consultation"
            heading={`Your consultation was ${statusLabel}`}
            intro={`Hi ${typedPayload.healer_name}, there has been an update to your consultation with ${typedPayload.healie_name}.`}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Updated consultation details',
              detailList([
                { label: 'Healie', value: typedPayload.healie_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
                { label: 'Current status', value: statusLabel },
              ]),
              typedPayload.status === 'cancelled' || typedPayload.status === 'no_show'
                ? 'alert'
                : 'soft'
            )}
            {actionReminder(
              typedPayload.status === 'confirmed'
                ? 'Keep this consultation on your calendar and return to the healer portal if details change.'
                : 'Open the consultation record to review the latest status and any next operational step.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_rescheduled': {
      const typedPayload = payload as EmailNotificationPayloadMap['appointment_rescheduled'];
      const counterpartLabel =
        typedPayload.audience === 'healie' ? 'Healer' : 'Healie';
      const ctaLabel =
        typedPayload.audience === 'healie' ? 'View consultation' : 'Open consultation';

      return {
        templateKey,
        subject: 'Your SheHealy consultation schedule has changed',
        textFallback: `Hi ${typedPayload.recipient_name}, your consultation schedule changed from ${formatNotificationDateTime(typedPayload.previous_starts_at)} to ${formatNotificationDateTime(typedPayload.next_starts_at)}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your consultation schedule has changed."
            eyebrow={
              typedPayload.audience === 'healie' ? 'Healie consultation' : 'Healer consultation'
            }
            heading="Your consultation was rescheduled"
            intro={`Hi ${typedPayload.recipient_name}, the consultation schedule has been updated in SheHealy.`}
            ctaLabel={ctaLabel}
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Updated consultation details',
              detailList([
                { label: counterpartLabel, value: typedPayload.counterpart_name },
                { label: 'Previous time', value: formatNotificationDateTime(typedPayload.previous_starts_at) },
                { label: 'New time', value: formatNotificationDateTime(typedPayload.next_starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {actionReminder(
              typedPayload.audience === 'healie'
                ? 'Open the consultation page to review the updated schedule and stay aligned with your healer.'
                : 'Open the consultation record to confirm the new schedule and prepare for the updated visit.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_refund_initiated': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['appointment_refund_initiated'];
      const refundAmount = formatRefundAmount(
        typedPayload.refund_amount_subunits,
        typedPayload.currency
      );
      const statusLabel =
        typedPayload.refund_status === 'completed' ? 'completed' : 'initiated';

      return {
        templateKey,
        subject: `Your SheHealy refund was ${statusLabel}`,
        textFallback: `Hi ${typedPayload.healie_name}, your refund of ${refundAmount} was ${statusLabel}. Reference: ${typedPayload.provider_refund_id}.`,
        reactNode: (
          <EmailLayout
            preview={`Your refund of ${refundAmount} was ${statusLabel}.`}
            eyebrow="Healie consultation"
            heading={`Your refund was ${statusLabel}`}
            intro={`Hi ${typedPayload.healie_name}, we have updated the refund status for your SheHealy consultation.`}
            ctaLabel="View consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Refund details',
              detailList([
                { label: 'Amount', value: refundAmount },
                { label: 'Status', value: statusLabel },
                { label: 'Provider reference', value: typedPayload.provider_refund_id },
                { label: 'Consultation time', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              typedPayload.refund_status === 'completed' ? 'soft' : 'default'
            )}
            {actionReminder(
              'Open your consultation record if you want to review the cancellation and refund context.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_reminder': {
      const typedPayload = payload as EmailNotificationPayloadMap['appointment_reminder'];
      const counterpartLabel =
        typedPayload.audience === 'healie' ? 'Healer' : 'Healie';
      const ctaLabel =
        typedPayload.audience === 'healie' ? 'View consultation' : 'Open consultation';
      const reminderWindow = formatReminderWindowLabel(typedPayload.reminder_window);

      return {
        templateKey,
        subject: `Reminder: your SheHealy consultation is ${reminderWindow}`,
        textFallback: `Hi ${typedPayload.recipient_name}, this is a reminder that your consultation is ${reminderWindow}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your consultation is ${reminderWindow}.`}
            eyebrow={
              typedPayload.audience === 'healie' ? 'Healie consultation' : 'Healer consultation'
            }
            heading={`Your consultation is ${reminderWindow}`}
            intro={`Hi ${typedPayload.recipient_name}, this is a quick reminder about your upcoming SheHealy consultation.`}
            ctaLabel={ctaLabel}
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation reminder',
              detailList([
                { label: counterpartLabel, value: typedPayload.counterpart_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {actionReminder(
              typedPayload.audience === 'healie'
                ? 'Open the consultation page if you need the latest details before your session begins.'
                : 'Open the consultation record if you need to review the schedule or prepare before the session.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'consultation_note_available': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['consultation_note_available'];

      return {
        templateKey,
        subject: 'Your SheHealy consultation note is now available',
        textFallback: `Hi ${typedPayload.healie_name}, your consultation note from ${typedPayload.healer_name} is now available. ${typedPayload.follow_up_plan ? `Follow-up plan: ${typedPayload.follow_up_plan}. ` : ''}Open it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your consultation note is available."
            eyebrow="Healie consultation"
            heading="Your consultation note is available"
            intro={`Hi ${typedPayload.healie_name}, your consultation note from ${typedPayload.healer_name} is now ready in SheHealy.`}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation snapshot',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                { label: 'Consultation time', value: formatNotificationDateTime(typedPayload.starts_at) },
              ]),
              'soft'
            )}
            {typedPayload.follow_up_plan
              ? card('Follow-up plan', paragraph(typedPayload.follow_up_plan))
              : null}
            {actionReminder(
              'Open the consultation to review your note, follow-up guidance, and any care plan shared with you.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healie_prescription_pdf': {
      const typedPayload = payload as EmailNotificationPayloadMap['healie_prescription_pdf'];
      const medicationLines = typedPayload.medications
        .map(formatMedicationSummaryItem)
        .filter(Boolean);
      const isPrescriptionUpdate = typedPayload.prescription_event === 'updated';
      const subject = isPrescriptionUpdate
        ? `Your SheHealy prescription was updated by ${typedPayload.healer_name}`
        : `Your SheHealy prescription from ${typedPayload.healer_name}`;
      const textFallback = isPrescriptionUpdate
        ? `Hi ${typedPayload.healie_name}, ${typedPayload.healer_name} has updated your prescription. The latest PDF is attached. Appointment: ${formatNotificationDateTime(typedPayload.starts_at)}. Open your consultation at ${typedPayload.consultation_url}.`
        : `Hi ${typedPayload.healie_name}, your prescription from ${typedPayload.healer_name} is attached as a PDF. Appointment: ${formatNotificationDateTime(typedPayload.starts_at)}. Open your consultation at ${typedPayload.consultation_url}.`;
      const preview = isPrescriptionUpdate
        ? 'Your updated prescription PDF is attached.'
        : 'Your prescription PDF is attached.';
      const heading = isPrescriptionUpdate
        ? 'Your prescription was updated'
        : 'Your prescription is ready';
      const intro = isPrescriptionUpdate
        ? `Hi ${typedPayload.healie_name}, ${typedPayload.healer_name} has updated your prescription from the recent appointment. The latest PDF is attached for your records.`
        : `Hi ${typedPayload.healie_name}, ${typedPayload.healer_name} has shared your latest prescription from the recent appointment. A PDF copy is attached to this email for your records.`;

      return {
        templateKey,
        subject,
        textFallback,
        reactNode: (
          <EmailLayout
            preview={preview}
            eyebrow="Consultation follow-up"
            heading={heading}
            intro={intro}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Appointment summary',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                {
                  label: 'Date and time',
                  value: formatNotificationDateTime(typedPayload.starts_at),
                },
                { label: 'Type', value: typedPayload.appointment_type },
                { label: 'Mode', value: typedPayload.consultation_mode },
                {
                  label: 'Follow-up',
                  value: typedPayload.follow_up_at
                    ? formatNotificationDateTime(typedPayload.follow_up_at)
                    : 'Not required',
                },
              ]),
              'soft'
            )}
            {card(
              'Included in your PDF',
              bulletList(
                medicationLines.length > 0
                  ? medicationLines
                  : ['Your healer did not add medication rows to this prescription.']
              )
            )}
            {actionReminder(
              'Please review the attached PDF carefully and reach out through SheHealy if you need clarification before your next visit.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'follow_up_reminder': {
      const typedPayload = payload as EmailNotificationPayloadMap['follow_up_reminder'];

      return {
        templateKey,
        subject: 'Reminder: a SheHealy follow-up is coming up',
        textFallback: `Hi ${typedPayload.healie_name}, you have a follow-up from ${typedPayload.healer_name} due on ${formatNotificationDateTime(typedPayload.due_at)}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="You have an upcoming follow-up reminder."
            eyebrow="Healie follow-up"
            heading="You have a follow-up coming up"
            intro={`Hi ${typedPayload.healie_name}, ${typedPayload.healer_name} set a follow-up for you in SheHealy.`}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Follow-up details',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                { label: 'Due', value: formatNotificationDateTime(typedPayload.due_at) },
                { label: 'Follow-up', value: typedPayload.follow_up_title },
              ]),
              'soft'
            )}
            {typedPayload.follow_up_notes
              ? card('Follow-up note', paragraph(typedPayload.follow_up_notes))
              : null}
            {actionReminder(
              'Open the consultation to review your follow-up plan and any care guidance before the due date.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'healie_cancellation_requested': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['healie_cancellation_requested'];

      return {
        templateKey,
        subject: 'Healie requested a SheHealy consultation cancellation',
        textFallback: `${typedPayload.healie_name} asked to cancel the ${typedPayload.consultation_mode} consultation scheduled for ${formatNotificationDateTime(typedPayload.starts_at)}. Review it at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="A healie asked to cancel an upcoming consultation."
            eyebrow="Healer consultation"
            heading="A healie requested cancellation"
            intro={`${typedPayload.healie_name} asked to cancel an upcoming SheHealy consultation and may need a quick review from your side.`}
            ctaLabel="Open consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation details',
              detailList([
                { label: 'Healie', value: typedPayload.healie_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {actionReminder(
              'Open the consultation to review the cancellation request and stay aligned with the admin workflow.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_cancellation_request_declined': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['appointment_cancellation_request_declined'];

      return {
        templateKey,
        subject: 'Your SheHealy cancellation request was reviewed',
        textFallback: `Hi ${typedPayload.healie_name}, your cancellation request for the ${typedPayload.consultation_mode} consultation with ${typedPayload.healer_name} on ${formatNotificationDateTime(typedPayload.starts_at)} was declined. Reason: ${typedPayload.reason}. Review the consultation at ${typedPayload.consultation_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your cancellation request was declined."
            eyebrow="Healie consultation"
            heading="Your cancellation request was declined"
            intro={`Hi ${typedPayload.healie_name}, the SheHealy admin team reviewed your cancellation request and kept the consultation in place.`}
            ctaLabel="View consultation"
            ctaHref={typedPayload.consultation_url}
          >
            {card(
              'Consultation details',
              detailList([
                { label: 'Healer', value: typedPayload.healer_name },
                { label: 'When', value: formatNotificationDateTime(typedPayload.starts_at) },
                { label: 'Mode', value: typedPayload.consultation_mode },
              ]),
              'soft'
            )}
            {card('Admin review note', paragraph(typedPayload.reason), 'alert')}
            {actionReminder(
              'Open the consultation page to review the latest status and prepare for the scheduled session.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'urgent_healie_case_opened': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['urgent_healie_case_opened'];

      return {
        templateKey,
        subject: 'Urgent healie case needs attention in SheHealy admin',
        textFallback: `${typedPayload.healie_name} has an urgent healie case in the admin portal. ${typedPayload.summary}. Open it at ${typedPayload.admin_healie_url}.`,
        reactNode: (
          <EmailLayout
            preview="Urgent healie case needs admin attention."
            eyebrow="Admin queue"
            heading="Urgent healie case opened"
            intro={`${typedPayload.healie_name} now has an urgent healie case that needs prompt admin attention.`}
            ctaLabel="Open healie case"
            ctaHref={typedPayload.admin_healie_url}
          >
            {card('Case summary', paragraph(typedPayload.summary), 'alert')}
            {actionReminder(
              'Open the healie case to review the signals, confirm ownership, and take the next operational step.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'appointment_exception_opened': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['appointment_exception_opened'];

      return {
        templateKey,
        subject: 'Consultation exception needs admin review in SheHealy',
        textFallback: `A consultation exception for ${typedPayload.healie_name} with ${typedPayload.healer_name} needs review. ${typedPayload.summary}. Open it at ${typedPayload.admin_appointment_url}.`,
        reactNode: (
          <EmailLayout
            preview="Consultation exception needs admin review."
            eyebrow="Admin queue"
            heading="Consultation exception opened"
            intro={`A consultation exception for ${typedPayload.healie_name} and ${typedPayload.healer_name} now needs admin review.`}
            ctaLabel="Open consultation case"
            ctaHref={typedPayload.admin_appointment_url}
          >
            {card(
              'Consultation context',
              detailList([
                { label: 'Healie', value: typedPayload.healie_name },
                { label: 'Healer', value: typedPayload.healer_name },
              ]),
              'soft'
            )}
            {card('Case summary', paragraph(typedPayload.summary), 'alert')}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_subscription_started': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_subscription_started'];
      const amount = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: typedPayload.currency,
        maximumFractionDigits: 0,
      }).format(typedPayload.amount_subunits / 100);

      return {
        templateKey,
        subject: `Your EIVA ${typedPayload.plan_name} plan is active`,
        textFallback: `Hello ${typedPayload.healie_name}, your EIVA ${typedPayload.plan_name} subscription is active at ${amount} per ${typedPayload.billing_interval}. Subscription reference: ${typedPayload.subscription_id}. Manage your subscription at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your EIVA ${typedPayload.plan_name} plan is active.`}
            eyebrow="EIVA subscription"
            heading="Your plan is active"
            intro={`Hello ${typedPayload.healie_name}, you can continue chatting with EIVA with your ${typedPayload.plan_name} plan.`}
            ctaLabel="Continue with EIVA"
            ctaHref={typedPayload.manage_url}
          >
            {card(
              'Plan details',
              detailList([
                { label: 'Plan', value: typedPayload.plan_name },
                {
                  label: 'Price',
                  value: `${amount} per ${typedPayload.billing_interval}`,
                },
                {
                  label: 'Started',
                  value: formatNotificationDateTime(typedPayload.started_at),
                },
                {
                  label: 'Next billing',
                  value: formatNotificationDateTime(
                    typedPayload.next_billing_at,
                  ),
                },
                {
                  label: 'Subscription reference',
                  value: typedPayload.subscription_id,
                },
              ]),
              'soft'
            )}
            {actionReminder(
              'Your plan renews automatically. You can manage or cancel it from your SheHealy account.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_subscription_cancelled': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_subscription_cancelled'];
      const accessMessage = typedPayload.access_ends_at
        ? `Your current paid access continues until ${formatNotificationDateTime(typedPayload.access_ends_at)}. You will not be charged again after that date.`
        : 'Your subscription has ended and no further recurring charges are scheduled.';

      return {
        templateKey,
        subject: `Your EIVA ${typedPayload.plan_name} renewal is cancelled`,
        textFallback: `Hello ${typedPayload.healie_name}, your EIVA ${typedPayload.plan_name} renewal has been cancelled. ${accessMessage} Subscription reference: ${typedPayload.subscription_id}. Manage your plan at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your EIVA ${typedPayload.plan_name} renewal is cancelled.`}
            eyebrow="EIVA subscription"
            heading="Your renewal is cancelled"
            intro={`Hello ${typedPayload.healie_name}, automatic renewal for your ${typedPayload.plan_name} plan has been cancelled.`}
            ctaLabel="Manage EIVA plan"
            ctaHref={typedPayload.manage_url}
          >
            {card(
              'Cancellation details',
              detailList([
                { label: 'Plan', value: typedPayload.plan_name },
                {
                  label: 'Access available until',
                  value: typedPayload.access_ends_at
                    ? formatNotificationDateTime(typedPayload.access_ends_at)
                    : 'Ended',
                },
                {
                  label: 'Subscription reference',
                  value: typedPayload.subscription_id,
                },
              ]),
              'soft'
            )}
            {actionReminder(accessMessage)}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_subscription_rejoined': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_subscription_rejoined'];
      const amount = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: typedPayload.currency,
        maximumFractionDigits: 0,
      }).format(typedPayload.amount_subunits / 100);
      const nextBilling = formatNotificationDateTime(
        typedPayload.next_billing_at,
      );

      return {
        templateKey,
        subject: `You have rejoined EIVA ${typedPayload.plan_name}`,
        textFallback: `Hello ${typedPayload.healie_name}, your EIVA ${typedPayload.plan_name} renewal is restored. Your existing paid access continues without a second plan charge today. Your next ${amount} charge is scheduled for ${nextBilling}. Subscription reference: ${typedPayload.subscription_id}. Manage your plan at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview={`Your EIVA ${typedPayload.plan_name} renewal is restored.`}
            eyebrow="EIVA subscription"
            heading="You have rejoined"
            intro={`Hello ${typedPayload.healie_name}, your current paid access continues and automatic renewal for your ${typedPayload.plan_name} plan is restored.`}
            ctaLabel="Continue with EIVA"
            ctaHref={typedPayload.manage_url}
          >
            {card(
              'Renewal details',
              detailList([
                { label: 'Plan', value: typedPayload.plan_name },
                {
                  label: 'Price',
                  value: `${amount} per ${typedPayload.billing_interval}`,
                },
                { label: 'Next billing', value: nextBilling },
                {
                  label: 'Subscription reference',
                  value: typedPayload.subscription_id,
                },
              ]),
              'soft'
            )}
            {actionReminder(
              `There is no second ${typedPayload.plan_name} plan charge today. Your next ${amount} charge is scheduled for ${nextBilling}.`
            )}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_payment_pending': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_payment_pending'];

      return {
        templateKey,
        subject: 'Action needed: your EIVA payment did not go through',
        textFallback: `Hello ${typedPayload.healie_name}, we could not renew your EIVA ${typedPayload.plan_name} plan. Your access remains available during the payment grace period ending ${formatNotificationDateTime(typedPayload.grace_ends_at)}. Update your payment method at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your EIVA renewal payment needs attention."
            eyebrow="EIVA billing"
            heading="Your renewal payment did not go through"
            intro={`Hello ${typedPayload.healie_name}, Razorpay will retry the payment while your ${typedPayload.plan_name} plan remains in its grace period.`}
            ctaLabel="Update payment method"
            ctaHref={typedPayload.manage_url}
          >
            {card(
              'Recovery window',
              detailList([
                { label: 'Plan', value: typedPayload.plan_name },
                {
                  label: 'Grace period ends',
                  value: formatNotificationDateTime(typedPayload.grace_ends_at),
                },
              ]),
              'alert'
            )}
            {actionReminder(
              'Update your payment method before the grace period ends to avoid interruption.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_payment_halted': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_payment_halted'];

      return {
        templateKey,
        subject: 'Your EIVA Standard access is paused',
        textFallback: `Hello ${typedPayload.healie_name}, Razorpay exhausted the retries for your EIVA ${typedPayload.plan_name} payment, so paid access is paused. Update your payment method before ${formatNotificationDateTime(typedPayload.recovery_cancel_at)} to avoid cancellation. Manage billing at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your EIVA access is paused until billing is resolved."
            eyebrow="EIVA billing"
            heading="Your paid access is paused"
            intro={`Hello ${typedPayload.healie_name}, the renewal retries for your ${typedPayload.plan_name} plan were unsuccessful.`}
            ctaLabel="Resolve payment"
            ctaHref={typedPayload.manage_url}
          >
            {card(
              'What happens next',
              detailList([
                { label: 'Plan', value: typedPayload.plan_name },
                {
                  label: 'Recovery deadline',
                  value: formatNotificationDateTime(
                    typedPayload.recovery_cancel_at
                  ),
                },
              ]),
              'alert'
            )}
            {actionReminder(
              'Update your payment method before the recovery deadline. Otherwise, this subscription will be cancelled automatically.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'eiva_payment_recovered': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['eiva_payment_recovered'];

      return {
        templateKey,
        subject: 'Your EIVA payment has recovered',
        textFallback: `Hello ${typedPayload.healie_name}, your EIVA ${typedPayload.plan_name} subscription is active again. Continue with EIVA at ${typedPayload.manage_url}.`,
        reactNode: (
          <EmailLayout
            preview="Your EIVA plan is active again."
            eyebrow="EIVA billing"
            heading="Your plan is active again"
            intro={`Hello ${typedPayload.healie_name}, your payment was completed and your ${typedPayload.plan_name} plan is back in good standing.`}
            ctaLabel="Continue with EIVA"
            ctaHref={typedPayload.manage_url}
          >
            {actionReminder(
              'No further billing action is needed. Thank you for resolving the payment.'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'admin_invitation': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['admin_invitation'];

      return {
        templateKey,
        subject: 'You’re invited to the SheHealy Admin Portal',
        textFallback: `Hi ${typedPayload.invitee_name}, ${typedPayload.inviter_name} invited you to join SheHealy as an administrator. Create your admin account before ${formatNotificationDateTime(typedPayload.expires_at)} using this one-time link: ${typedPayload.invite_url}`,
        reactNode: (
          <EmailLayout
            preview="Create your SheHealy administrator account."
            eyebrow="SheHealy Admin Portal"
            heading="Set up your admin access"
            intro={`Hi ${typedPayload.invitee_name}, ${typedPayload.inviter_name} invited you to join SheHealy as an administrator.`}
            ctaLabel="Set up admin account"
            ctaHref={typedPayload.invite_url}
            footerMessage="An existing SheHealy administrator invited this email address. If you were not expecting admin access, do not use the link."
            variant="admin"
          >
            {card(
              'Invitation details',
              detailList([
                {
                  label: 'Access',
                  value: 'SheHealy Administrator',
                },
                {
                  label: 'Expires',
                  value: formatNotificationDateTime(typedPayload.expires_at),
                },
              ]),
              'soft'
            )}
            {actionReminder(
              'Use the button above to create your password. This secure invitation link can only be used once.',
              'soft'
            )}
          </EmailLayout>
        ),
      };
    }
    case 'contact_inquiry_submitted': {
      const typedPayload =
        payload as EmailNotificationPayloadMap['contact_inquiry_submitted'];
      const phoneLabel = `${typedPayload.country_code} ${typedPayload.phone_number}`;

      return {
        templateKey,
        subject: `New SheHealy contact inquiry: ${typedPayload.subject}`,
        textFallback: `New SheHealy contact inquiry from ${typedPayload.name}. Email: ${typedPayload.email}. Phone: ${phoneLabel}. Subject: ${typedPayload.subject}. Remarks: ${typedPayload.remarks}. Submitted at: ${formatNotificationDateTime(typedPayload.submitted_at)}.`,
        reactNode: (
          <EmailLayout
            preview={`New contact inquiry from ${typedPayload.name}.`}
            eyebrow="Contact inquiry"
            heading="New contact form submission"
            intro="Someone submitted the SheHealy contact form. Their details and remarks are below."
          >
            {card(
              'Contact details',
              detailList([
                { label: 'Name', value: typedPayload.name },
                { label: 'Email', value: typedPayload.email },
                { label: 'Phone', value: phoneLabel },
                {
                  label: 'Submitted at',
                  value: formatNotificationDateTime(typedPayload.submitted_at),
                },
              ]),
              'soft'
            )}
            {card('Subject', paragraph(typedPayload.subject))}
            {card('Remarks', paragraph(typedPayload.remarks), 'soft')}
            {actionReminder(
              'Reply to the sender using the email address included above, or follow up by phone if needed.'
            )}
          </EmailLayout>
        ),
      };
    }
    default: {
      const exhaustiveCheck: never = templateKey;
      throw new Error(`Unsupported email template: ${exhaustiveCheck}`);
    }
  }
}

export function renderEmailTemplate<TTemplateKey extends EmailTemplateKey>(
  templateKey: TTemplateKey,
  payload: EmailNotificationPayloadMap[TTemplateKey]
): RenderedEmailTemplate<TTemplateKey> {
  return renderTemplateNode(templateKey, payload);
}

const bodyStyle = {
  backgroundColor: '#fcf9ff',
  color: '#31293f',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  margin: '0',
  padding: '0',
};

const canvasStyle = {
  backgroundColor: '#fcf9ff',
  backgroundImage:
    'linear-gradient(180deg, #fffdfd 0%, #f7f2ff 52%, #fcf9ff 100%)',
  width: '100%',
};

const canvasCellStyle = {
  padding: '32px 12px',
};

const containerStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #eee4ff',
  margin: '0 auto',
  maxWidth: '640px',
  overflow: 'hidden',
  boxShadow: '0 20px 56px rgba(49, 41, 63, 0.08)',
};

const adminContainerStyle = {
  borderRadius: '16px',
};

const heroStyle = {
  backgroundColor: '#f7f2ff',
  backgroundImage:
    'linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(247,242,255,0.96) 100%)',
};

const heroContentStyle = {
  padding: '24px 24px 22px',
};

const adminHeroStyle = {
  backgroundColor: '#30273a',
  backgroundImage: 'none',
};

const adminHeroContentStyle = {
  padding: '32px 32px 30px',
};

const adminBrandStyle = {
  color: '#d6c2ef',
};

const adminEyebrowStyle = {
  color: '#bdb3c6',
};

const adminHeadingStyle = {
  color: '#ffffff',
};

const adminIntroStyle = {
  color: '#ded8e4',
};

const brandStyle = {
  color: '#ae87ef',
  fontSize: '13px',
  fontWeight: '700',
  letterSpacing: '0.16em',
  margin: '0 0 10px',
  textTransform: 'uppercase' as const,
};

const eyebrowStyle = {
  color: '#6a6279',
  fontSize: '12px',
  fontWeight: '700',
  letterSpacing: '0.12em',
  margin: '0 0 10px',
  textTransform: 'uppercase' as const,
};

const headingStyle = {
  color: '#31293f',
  fontSize: '28px',
  fontWeight: '700',
  letterSpacing: '-0.02em',
  lineHeight: '1.18',
  margin: '0 0 10px',
};

const introStyle = {
  color: '#6a6279',
  fontSize: '16px',
  lineHeight: '1.65',
  margin: '0',
};

const heroCtaSectionStyle = {
  marginTop: '18px',
};

const contentStyle = {
  backgroundColor: '#ffffff',
};

const contentCellStyle = {
  padding: '26px 28px 8px',
};

const paragraphStyle = {
  color: '#4a4358',
  fontSize: '15px',
  lineHeight: '1.72',
  margin: '0 0 14px',
};

const cardBaseStyle = {
  borderRadius: '10px',
  marginBottom: '16px',
};

const cardContentStyle = {
  padding: '18px 20px',
};

const cardDefaultStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #eee4ff',
};

const cardSoftStyle = {
  backgroundColor: '#fcf9ff',
  border: '1px solid #eee4ff',
};

const cardAlertStyle = {
  backgroundColor: '#fff7fb',
  border: '1px solid #f7d8ea',
};

const cardTitleStyle = {
  color: '#31293f',
  fontSize: '15px',
  fontWeight: '700',
  margin: '0 0 12px',
};

const detailRowWrapperStyle = {
  marginBottom: '8px',
};

const detailRowStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #f1ecfb',
  borderRadius: '7px',
};

const detailRowContentStyle = {
  padding: '11px 12px',
};

const detailLabelStyle = {
  color: '#8a8298',
  fontSize: '11px',
  fontWeight: '700',
  letterSpacing: '0.1em',
  margin: '0 0 4px',
  textTransform: 'uppercase' as const,
};

const detailValueStyle = {
  color: '#31293f',
  fontSize: '14px',
  fontWeight: '600',
  lineHeight: '1.5',
  margin: '0',
};

const bulletRowStyle = {
  marginBottom: '8px',
};

const bulletDotStyle = {
  color: '#ae87ef',
  display: 'inline-block',
  fontSize: '16px',
  lineHeight: '1',
  margin: '0 8px 0 0',
  verticalAlign: 'top',
};

const bulletTextStyle = {
  color: '#4a4358',
  display: 'inline-block',
  fontSize: '14px',
  lineHeight: '1.68',
  margin: '0',
  width: '92%',
};

const actionReminderStyle = {
  backgroundColor: '#31293f',
  borderRadius: '10px',
  marginBottom: '16px',
};

const actionReminderContentStyle = {
  padding: '16px 20px',
};

const actionReminderSoftStyle = {
  backgroundColor: '#f4eff8',
  border: '1px solid #e5d9ef',
};

const actionReminderSoftLabelStyle = {
  color: '#71469b',
};

const actionReminderSoftTextStyle = {
  color: '#43384d',
};

const actionReminderLabelStyle = {
  color: '#c9aef7',
  fontSize: '11px',
  fontWeight: '700',
  letterSpacing: '0.12em',
  margin: '0 0 6px',
  textTransform: 'uppercase' as const,
};

const actionReminderTextStyle = {
  color: '#ffffff',
  fontSize: '14px',
  lineHeight: '1.6',
  margin: '0',
};

const buttonStyle = {
  backgroundColor: '#31293f',
  borderRadius: '999px',
  color: '#ffffff',
  display: 'inline-block',
  fontSize: '14px',
  fontWeight: '700',
  padding: '13px 22px',
  textDecoration: 'none',
};

const adminButtonStyle = {
  backgroundColor: '#8057ad',
  borderRadius: '8px',
};

const dividerStyle = {
  borderColor: '#eee4ff',
  margin: '8px 28px 0',
};

const footerSectionStyle = {
  backgroundColor: '#ffffff',
};

const footerCellStyle = {
  padding: '20px 28px 26px',
};

const footerHeadingStyle = {
  color: '#31293f',
  fontSize: '13px',
  fontWeight: '700',
  margin: '0 0 8px',
};

const footerTextStyle = {
  color: '#7b7389',
  fontSize: '12px',
  lineHeight: '1.65',
  margin: '0 0 8px',
};
