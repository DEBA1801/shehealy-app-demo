import type { LegalDocument } from './LegalDocumentPage';

export const privacyDocument: LegalDocument = {
  title: 'Privacy Policy',
  summary:
    'This draft explains the information SheHealy processes to provide accounts, assessments, consultations, payments, communications, and support.',
  sections: [
    {
      heading: 'Information we process',
      paragraphs: [
        'We may process account details, profile and contact information, assessment and chat content, appointment records, consultation information, payment references, support requests, and technical service logs.',
        'Payment card and bank credentials entered into Razorpay are handled by Razorpay. SheHealy stores payment identifiers and status information needed for reconciliation and support.',
      ],
    },
    {
      heading: 'How information is used',
      paragraphs: [
        'Information is used to authenticate users, provide requested care and platform features, operate Eiva with explicit consent, process payments, prevent abuse, communicate service events, and meet legal or safety obligations.',
        'Access is limited by role and operational need. No online service can promise absolute security, and SheHealy continuously reviews safeguards and providers.',
      ],
    },
    {
      heading: 'Choices and contact',
      paragraphs: [
        'Users may contact info@shehealy.com to ask about access, correction, consent withdrawal, or deletion, subject to legal, clinical, safety, and financial record-retention requirements.',
      ],
    },
  ],
};

export const termsDocument: LegalDocument = {
  title: 'Terms of Use',
  summary:
    'These draft terms describe the rules for using SheHealy, its independent healer network, and Eiva.',
  sections: [
    {
      heading: 'Service boundaries',
      paragraphs: [
        'SheHealy provides technology for wellbeing support, assessments, scheduling, communications, and access to independent healthcare professionals. Eiva is not a clinician, emergency service, or diagnostic tool.',
        'If there is immediate danger or a medical emergency, contact local emergency services or go to the nearest emergency department.',
      ],
    },
    {
      heading: 'Account responsibilities',
      paragraphs: [
        'Users must provide accurate information, protect account access, use the service lawfully, and avoid attempts to access another person’s records or disrupt the platform.',
      ],
    },
    {
      heading: 'Availability and liability',
      paragraphs: [
        'Features and provider availability may change. Clinical decisions remain between the user and the relevant healthcare professional. Final wording requires legal approval before publication.',
      ],
    },
  ],
};

export const refundDocument: LegalDocument = {
  title: 'Cancellation and Refund Policy',
  summary:
    'This draft describes how appointment cancellations, payment exceptions, and donation payment errors are reviewed.',
  sections: [
    {
      heading: 'Appointments',
      paragraphs: [
        'Cancellation and refund eligibility depends on appointment status, timing, provider availability, and the payment method. Requests are reviewed through the SheHealy support and administration workflow.',
      ],
    },
    {
      heading: 'Payment exceptions',
      paragraphs: [
        'Duplicate or incorrectly captured payments should be reported promptly with the relevant payment reference. Approved refunds are returned through the original provider where possible and may take additional provider processing time.',
      ],
    },
    {
      heading: 'Donations',
      paragraphs: [
        'Completed donations are generally final, except for duplicate charges, unauthorized transactions, or processing errors verified by SheHealy and its payment provider.',
      ],
    },
  ],
};

export const aiConsentDocument: LegalDocument = {
  title: 'AI Consent Guidelines',
  summary:
    'This draft explains how Eiva uses information and what consenting to AI-assisted support means.',
  sections: [
    {
      heading: 'What Eiva does',
      paragraphs: [
        'With explicit consent, Eiva may use assessment answers, chat context, and account-linked history to provide supportive, non-diagnostic guidance and suggest next steps.',
      ],
    },
    {
      heading: 'Important limits',
      paragraphs: [
        'AI output may be incomplete or incorrect and must not be treated as a diagnosis, prescription, emergency response, or replacement for professional care.',
      ],
    },
    {
      heading: 'Consent choices',
      paragraphs: [
        'AI and data-processing consent are recorded with a policy version and timestamp. Consent can be withdrawn, although doing so disables Eiva features that require processing this context.',
      ],
    },
  ],
};

export const donationPolicyDocument: LegalDocument = {
  title: 'Donation Policy',
  summary:
    'This draft explains donation processing, public recognition, receipts, and financial claims.',
  sections: [
    {
      heading: 'Processing',
      paragraphs: [
        'Online donations are recorded only after Razorpay confirms a captured payment matching the expected order, amount, and currency. Manual bank transfers remain pending until SheHealy confirms receipt.',
      ],
    },
    {
      heading: 'Public recognition',
      paragraphs: [
        'Completed donations may appear on the Wall of Support using the chosen display name and message. Selecting anonymous display hides the donor name from that wall.',
      ],
    },
    {
      heading: 'Receipts and tax documents',
      paragraphs: [
        'A payment receipt is not itself a guarantee of tax deductibility. Any tax certificate is issued separately only when SheHealy confirms eligibility and required donor information.',
      ],
    },
  ],
};
