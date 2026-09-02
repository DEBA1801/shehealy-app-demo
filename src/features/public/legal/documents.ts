import type { LegalDocument } from './LegalDocumentPage';

export const cookieDocument: LegalDocument = {
  title: 'Cookie Policy',
  effectiveDate: 'September 2, 2026',
  isPublished: true,
  summary:
    'This policy explains which browser technologies SheHealy uses, why we use them, and how you can control optional analytics and marketing technologies.',
  sections: [
    {
      heading: 'Essential technologies',
      paragraphs: [
        'Essential cookies and local browser storage support security, authentication, payments, service continuity, and remembering your privacy choice. They are required for the platform to work and cannot be disabled through the cookie preferences panel.',
      ],
    },
    {
      heading: 'Analytics',
      paragraphs: [
        'With your permission, SheHealy uses Google Analytics to understand aggregate website usage and performance. Google Analytics remains unloaded until you enable Analytics in cookie preferences.',
      ],
    },
    {
      heading: 'Marketing measurement',
      paragraphs: [
        'With your permission, SheHealy uses Meta Pixel and Meta Conversions API to measure page visits and campaign outcomes such as registration, contact submission, and consultation booking. These tools remain disabled until you enable Marketing in cookie preferences.',
        'SheHealy does not send EIVA conversations, assessment answers, consultation notes, contact-form remarks, symptoms, provider names, email addresses, or phone numbers to Meta through this integration.',
      ],
    },
    {
      heading: 'Your choices',
      paragraphs: [
        'Analytics and Marketing are disabled by default. You can accept all, reject all, or choose categories separately. Your preference is stored for 180 days. You can change or withdraw your choice at any time using the Cookie settings link in the website footer.',
        'When you withdraw a previously granted category, SheHealy stops future optional tracking, removes accessible Google and Meta measurement cookies from the SheHealy domain, and reloads the page so those tools are no longer active.',
      ],
    },
    {
      heading: 'Third-party information',
      paragraphs: [
        'Google and Meta process information under their own terms and privacy notices when their technologies are enabled. This may include browser and device information, IP address, page URL, measurement identifiers, and permitted conversion details.',
      ],
    },
    {
      heading: 'Contact',
      paragraphs: [
        'For questions or privacy requests, contact info@shehealy.com. Grievance Officer: Dr. Devesh Rawat at devesh@shehealy.com.',
      ],
    },
  ],
};

export const privacyDocument: LegalDocument = {
  title: 'Privacy Policy',
  effectiveDate: 'July 13, 2026',
  isPublished: true,
  summary:
    'SheHealy is a women\'s emotional and mental wellness platform operated from India. This policy explains how SheHealy collects, uses, shares, protects, and retains personal data for shehealy.com and EIVA.',
  sections: [
    {
      heading: '1.1 Who We Are',
      paragraphs: [
        'SheHealy is a women\'s emotional and mental wellness platform operated from India. EIVA (Emotionally Intelligent Virtual Assistant) is SheHealy\'s AI-powered companion. Registered contact: info@shehealy.com. This address is actively monitored.',
      ],
    },
    {
      heading: '1.2 What Data We Collect',
      blocks: [
        {
          type: 'table',
          headers: ['Data Type', 'Purpose'],
          rows: [
            ['Name, email, age, country', 'Account creation and communication'],
            ['Mood entries, journal notes, check-in responses', 'Personalised wellness support'],
            ['EIVA conversation content', 'Service delivery, safety monitoring'],
            ['PHQ-9 and GAD-7 screening responses', 'Clinical pre-screening'],
            ['Appointment and booking details', 'Consultation management'],
            [
              'Google Calendar connection data for healers',
              'Optional calendar selection and synchronization of confirmed SheHealy appointments',
            ],
            ['Device type, browser, IP address', 'Security and service improvement'],
          ],
        },
        {
          type: 'paragraph',
          text: 'We do not collect payment card details directly. Payments are processed by third-party gateways (Razorpay / Stripe) under their own privacy policies. SheHealy is not responsible for payment gateway downtime or third-party processing errors.',
        },
      ],
    },
    {
      heading: '1.3 Educational Content Disclaimer',
      blocks: [
        {
          type: 'callout',
          title: 'Educational Content - Important Notice',
          items: [
            'All content on the SheHealy platform, including blogs, articles, wellness plans, educational videos, breathing exercises, and self-help resources, is provided for informational and educational purposes only.',
            'This content does not constitute professional medical, psychiatric, psychological, or therapeutic advice.',
            'Educational content should not be used as a substitute for consultation with a qualified healthcare professional.',
            'SheHealy does not guarantee the accuracy, completeness, or fitness for purpose of any educational content on the platform.',
            'If you have concerns about your mental or physical health, consult a licensed practitioner.',
          ],
        },
      ],
    },
    {
      heading: '1.4 Legal Basis for Processing',
      blocks: [
        {
          type: 'paragraph',
          text: 'We process your personal data under the following lawful grounds:',
        },
        {
          type: 'list',
          items: [
            'Consent: freely given, specific, informed, unconditional, and withdrawable at any time.',
            'Contract performance: to deliver services you have subscribed to.',
            'Legitimate interests: platform safety, fraud prevention, and service improvement.',
            'Legal obligation: compliance with Indian law and applicable regulations.',
          ],
        },
        {
          type: 'paragraph',
          text: 'We comply with India\'s Digital Personal Data Protection Act 2023 (DPDP Act) and DPDP Rules 2025, the Information Technology Act 2000, IT (SPDI) Rules 2011, and, for users in the European Economic Area, the General Data Protection Regulation (EU) 2016/679 (GDPR). Regulatory references in this document reflect the law as at June 2026 and will be updated annually.',
        },
      ],
    },
    {
      heading: '1.5 Sensitive Health Data',
      paragraphs: [
        'Emotional, psychological, and health-related information you share with EIVA or during consultations is classified as sensitive personal data under Indian law and special category data under GDPR. We process this data solely to deliver our services to you. We do not sell, rent, or share it with advertisers. We do not use it for automated profiling that produces legal or significant decisions about you without human review.',
      ],
    },
    {
      heading: '1.6 How We Use Your Data',
      blocks: [
        {
          type: 'list',
          items: [
            'To operate and personalise EIVA conversations.',
            'To match you with appropriate healers.',
            'To facilitate and manage consultations.',
            'To send appointment confirmations and service communications.',
            'To generate anonymised, aggregated research insights, never individual-level insights.',
            'To comply with legal obligations including crisis safety protocols.',
          ],
        },
      ],
    },
    {
      heading: '1.7 Who We Share Data With',
      blocks: [
        {
          type: 'table',
          headers: ['Recipient', 'Purpose'],
          rows: [
            ['Licensed healers on our platform', 'Your consultation and care'],
            ['Anthropic / OpenAI (AI providers)', 'EIVA conversation processing'],
            ['Cloud hosting providers', 'Data storage and security'],
            ['Payment processors (Razorpay / Stripe)', 'Transaction processing'],
            ['Legal authorities', 'Where required by law'],
          ],
        },
        {
          type: 'paragraph',
          text: 'We do not share your identifiable data with any other third party without your explicit consent. All third-party processors are bound by data processing agreements.',
        },
      ],
    },
    {
      heading: '1.8 Your Content - Ownership and Processing',
      paragraphs: [
        'Users retain full ownership of all personal content they create on SheHealy, including journal entries, EIVA chat messages, mood logs, check-in responses, and voice notes. By using SheHealy, you grant SheHealy a limited, non-exclusive, royalty-free licence to process, store, and use your content solely to deliver and improve the service to you. SheHealy will not use your personal content for advertising, third-party sale, or commercial exploitation. Anonymised and aggregated insights derived from content may be used for platform improvement and research.',
      ],
    },
    {
      heading: '1.8A Google Calendar Integration and Google User Data',
      blocks: [
        {
          type: 'paragraph',
          text: 'SheHealy offers healers an optional Google Calendar integration. Connecting Google Calendar is not required to use the healer portal. SheHealy requests Google authorization only after a healer chooses to connect the integration and Google displays the permissions being requested.',
        },
        {
          type: 'table',
          headers: ['Google OAuth scope', 'Access and purpose'],
          rows: [
            [
              'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
              'Reads the healer\'s calendar list and calendar metadata, including calendar identifiers, names, primary-calendar status, and access role, so the healer can choose which calendar will receive SheHealy appointments.',
            ],
            [
              'https://www.googleapis.com/auth/calendar.events',
              'Permits access to calendar events. SheHealy uses this scope to create, update, and delete only the private SheHealy appointment events managed by the integration when a consultation is confirmed, rescheduled, moved to another selected calendar, or cancelled. The integration does not fetch or display the healer\'s existing unrelated event list.',
            ],
          ],
        },
        {
          type: 'paragraph',
          text: 'When a healer connects Google Calendar, SheHealy accesses and processes the calendar identifier associated with the primary calendar, which may be the same as the healer\'s Google Account email address, calendar identifiers and names, the granted scope list, and OAuth access and refresh tokens. SheHealy does not request the userinfo.email or userinfo.profile scopes and does not use the Google UserInfo API to access the healer\'s Google profile, public personal information, or separate Google Account profile details. A synchronized event may contain the consultation date and time, consultation mode, the healie\'s first name, an in-person location when applicable, a private SheHealy appointment identifier, and a link back to the healer\'s SheHealy appointment page. Events created by the integration are marked private.',
        },
        {
          type: 'paragraph',
          text: 'SheHealy uses Google user data solely to provide and maintain the healer-facing Google Calendar synchronization feature. Google user data is not sold, rented, used for advertising or retargeting, used to determine creditworthiness, provided to data brokers or information resellers, or used to train general-purpose or personalized artificial intelligence or machine-learning models.',
        },
        {
          type: 'paragraph',
          text: 'We do not disclose Google user data to unrelated third parties. Data may be processed by our contracted cloud hosting and infrastructure providers only as necessary to operate and secure the integration, or disclosed where required by applicable law. Human access is restricted to circumstances where the healer has given affirmative permission, access is necessary to investigate a security or technical incident, or disclosure is legally required.',
        },
        {
          type: 'paragraph',
          text: 'OAuth access and refresh tokens are encrypted at rest and protected in transit. Access is limited to authorized SheHealy systems and personnel with an operational need. We maintain reasonable technical and organizational safeguards designed to prevent unauthorized access, use, alteration, loss, or disclosure.',
        },
        {
          type: 'paragraph',
          text: 'A healer can stop synchronization from the Google Calendar settings in the SheHealy healer portal and can separately revoke SheHealy access from the security settings of their Google Account. Disconnecting in SheHealy clears the stored OAuth access token, refresh token, token expiry, selected calendar identifier, and selected calendar name, and stops future synchronization. Existing events already created in Google Calendar may remain in that calendar and can be deleted by the healer. Limited connection and synchronization records may be retained for account administration, security, troubleshooting, and legal compliance and are deleted or anonymised when no longer required. A healer may request deletion by emailing info@shehealy.com, subject to applicable legal retention obligations.',
        },
        {
          type: 'paragraph',
          text: 'SheHealy\'s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements: https://developers.google.com/terms/api-services-user-data-policy.',
        },
      ],
    },
    {
      heading: '1.9 International Data Transfers',
      paragraphs: [
        'Our AI providers (Anthropic, OpenAI) may process data outside India. Such transfers are conducted under appropriate safeguards including standard contractual clauses. For EEA users, transfers comply with GDPR Chapter V requirements.',
      ],
    },
    {
      heading: '1.10 Data Retention',
      blocks: [
        {
          type: 'table',
          headers: ['Data Category', 'Retention Period'],
          rows: [
            ['Account and profile data', 'Duration of account + 3 years'],
            ['Consultation and EMR records', '7 years (medical record requirement, India)'],
            ['EIVA conversation logs', '2 years or account deletion, whichever is earlier'],
            ['Anonymised analytics', 'Indefinitely'],
          ],
        },
        {
          type: 'paragraph',
          text: 'You may request deletion at any time. Certain data may be retained longer where required by law or for the safety of others.',
        },
      ],
    },
    {
      heading: '1.11 Your Rights',
      blocks: [
        {
          type: 'list',
          items: [
            'Access your personal data.',
            'Correct inaccurate data.',
            'Erase your data, subject to legal retention obligations.',
            'Withdraw consent at any time without affecting prior processing.',
            'Request data portability if you are a GDPR user.',
            'Object to processing for certain purposes.',
            'Lodge a complaint with the Data Protection Board of India or your local supervisory authority.',
          ],
        },
        {
          type: 'paragraph',
          text: 'To exercise any right, contact info@shehealy.com. We aim to respond within 30 days.',
        },
      ],
    },
    {
      heading: '1.12 Crisis and Safety Exception',
      paragraphs: [
        'If EIVA or our clinical team identifies an immediate risk to your life or the life of others, we may share necessary information with emergency services or next of kin. This is the only circumstance under which confidentiality may be overridden, consistent with Mental Healthcare Act 2017, Section 23 and global clinical safety standards.',
      ],
    },
    {
      heading: '1.13 Children',
      paragraphs: [
        'Our services are not directed to persons under 18. We do not knowingly collect data from minors. If you believe a minor has used our platform, contact info@shehealy.com immediately.',
      ],
    },
    {
      heading: '1.14 Cookies',
      paragraphs: [
        'We use essential technologies for platform function and optional analytics and marketing technologies only with your permission. You may manage cookie preferences at any time through the cookie banner or the Cookie settings link in the website footer. A detailed Cookie Policy is available at shehealy.com/cookies.',
      ],
    },
    {
      heading: '1.15 Changes to This Policy',
      paragraphs: [
        'We will notify registered users of material changes by email at least 14 days before they take effect. Continued use after that date constitutes acceptance.',
      ],
    },
    {
      heading: 'Privacy Contact',
      blocks: [
        {
          type: 'list',
          items: [
            'Email: info@shehealy.com (actively monitored).',
            'Grievance Officer: Dr. Devesh Rawat | devesh@shehealy.com.',
            'Legal / DMCA: legal@shehealy.com (actively monitored).',
            'Response guaranteed within 30 days.',
          ],
        },
      ],
    },
  ],
};

export const termsDocument: LegalDocument = {
  title: 'Terms of Use',
  effectiveDate: 'July 13, 2026',
  isPublished: true,
  summary:
    'These Terms govern access to shehealy.com, EIVA, SheHealy consultations, educational content, and related wellness features.',
  sections: [
    {
      heading: '2.1 Acceptance',
      paragraphs: [
        'By accessing shehealy.com or using EIVA, you agree to these Terms. If you do not agree, do not use the platform.',
      ],
    },
    {
      heading: '2.2 Who May Use SheHealy',
      blocks: [
        {
          type: 'list',
          items: [
            'You must be 18 years of age or older.',
            'You must use the platform for personal, non-commercial purposes.',
            'You must access the platform from a jurisdiction where our services are lawfully available.',
          ],
        },
      ],
    },
    {
      heading: '2.3 What SheHealy Is - and Is Not',
      blocks: [
        {
          type: 'paragraph',
          text: 'SheHealy provides:',
        },
        {
          type: 'list',
          items: [
            'AI-assisted emotional support through EIVA.',
            'Pre-screening tools (PHQ-9, GAD-7) for personal awareness only.',
            'Connection to licensed mental health professionals for consultation.',
            'Wellness, self-help resources, and educational content.',
          ],
        },
        {
          type: 'paragraph',
          text: 'SheHealy does not provide:',
        },
        {
          type: 'list',
          items: [
            'Medical diagnosis or clinical treatment.',
            'Emergency mental health services.',
            'A substitute for professional psychiatric or psychological care.',
            'Crisis intervention services.',
          ],
        },
      ],
    },
    {
      heading: '2.4 Educational Content Disclaimer',
      blocks: [
        {
          type: 'callout',
          title: 'Educational Content - Important Notice',
          items: [
            'All content on the platform, including blogs, videos, wellness plans, exercises, and articles, is for informational and educational purposes only.',
            'It does not constitute professional medical, psychiatric, or therapeutic advice.',
            'It must not replace consultation with a qualified and licensed healthcare professional.',
            'SheHealy makes no warranty that educational content is accurate, complete, or suitable for any individual\'s circumstances.',
          ],
        },
      ],
    },
    {
      heading: '2.5 AI Disclaimer - EIVA Limitations',
      blocks: [
        {
          type: 'list',
          items: [
            'EIVA is an AI companion, not a licensed therapist, psychologist, or medical professional.',
            'AI-generated responses may be inaccurate, incomplete, or contextually inappropriate.',
            'Users must not rely solely on EIVA for any medical, psychiatric, or clinical decision.',
            'EIVA does not diagnose conditions, prescribe treatment, or provide clinical advice.',
            'Always consult a licensed healthcare professional for medical or mental health decisions.',
            'SheHealy is not liable for any harm arising from reliance on AI-generated content.',
          ],
        },
      ],
    },
    {
      heading: '2.6 AI Intellectual Property Protection',
      blocks: [
        {
          type: 'callout',
          title: 'AI Intellectual Property - Important Notice',
          items: [
            'EIVA\'s conversational framework, training approach, system architecture, and response methodology constitute proprietary intellectual property of SheHealy.',
            'Users may not scrape, extract, or systematically collect EIVA conversation outputs for any purpose.',
            'Users may not use EIVA outputs to train, fine-tune, or develop any artificial intelligence or machine learning model.',
            'Users may not use EIVA outputs to build products or services that compete with SheHealy.',
            'Violation of this clause may result in immediate account termination and legal action.',
          ],
        },
      ],
    },
    {
      heading: '2.7 Consent to AI Interaction',
      blocks: [
        {
          type: 'list',
          items: [
            'By using EIVA, you explicitly acknowledge and consent that you are interacting with an artificial intelligence system, not a human.',
            'Your conversations with EIVA may be processed by third-party AI providers (Anthropic, OpenAI) subject to their own data processing terms.',
            'You accept the inherent limitations of AI-generated emotional support.',
            'You understand EIVA cannot replace clinical care and accept this limitation.',
          ],
        },
      ],
    },
    {
      heading: '2.8 Health Outcomes Disclaimer',
      blocks: [
        {
          type: 'list',
          items: [
            'SheHealy does not guarantee any specific health or wellness outcome.',
            'Therapy, counselling, and emotional support outcomes vary between individuals.',
            'Recovery, improvement, and wellbeing depend on many personal and clinical factors beyond SheHealy\'s control.',
            'PHQ-9 and GAD-7 screening scores provided by EIVA are for personal awareness only and do not constitute clinical diagnosis.',
            'If your symptoms worsen or you are in crisis, seek immediate professional help.',
          ],
        },
      ],
    },
    {
      heading: '2.9 Clinical Disclaimer',
      paragraphs: [
        'In accordance with India\'s Mental Healthcare Act 2017 and Telemedicine Practice Guidelines 2020, online consultations on SheHealy are conducted by independently registered healthcare professionals. SheHealy is a technology platform that facilitates these connections. Clinical responsibility rests with the individual registered practitioner.',
      ],
    },
    {
      heading: '2.10 Teleconsultation Consent',
      blocks: [
        {
          type: 'list',
          items: [
            'By booking a teleconsultation, you acknowledge that teleconsultation has inherent limitations compared to in-person care.',
            'Technical issues including internet failure, audio/video disruption, or platform outages may occur and may affect consultation quality.',
            'Teleconsultation is not always a substitute for in-person examination, particularly for complex or emergency presentations.',
            'Your healer may recommend in-person assessment if clinically necessary.',
            'SheHealy is not liable for clinical outcomes where technical limitations affected the consultation.',
          ],
        },
      ],
    },
    {
      heading: '2.10A Google Calendar Integration for Healers',
      blocks: [
        {
          type: 'paragraph',
          text: 'Eligible healers may optionally connect a Google Account to synchronize confirmed SheHealy appointments with a calendar selected by the healer. The integration is not required to use the healer portal. By choosing to connect it and approving Google\'s authorization screen, the healer authorizes SheHealy to use the permissions described below only for this feature.',
        },
        {
          type: 'list',
          items: [
            'The https://www.googleapis.com/auth/calendar.calendarlist.readonly scope is used to read calendar identifiers, names, primary-calendar status, and access roles so the healer can select a destination calendar.',
            'The https://www.googleapis.com/auth/calendar.events scope permits calendar-event access and is used by SheHealy to create, update, move, and delete private events managed by SheHealy for confirmed, rescheduled, or cancelled consultations.',
            'SheHealy does not request the userinfo.email or userinfo.profile scopes and does not use the Google UserInfo API to access the healer\'s Google profile or public personal information.',
            'The primary-calendar identifier returned through the Calendar API may be the same as the healer\'s Google Account email address.',
            'A synchronized event may include appointment date and time, consultation mode, the healie\'s first name, an applicable in-person location, a private SheHealy appointment identifier, and a link to the appointment in the healer portal.',
            'The healer must connect only a Google Account and calendar that they are authorized to use and must keep their Google Account secure.',
            'The healer may disable synchronization or disconnect Google Calendar through the healer portal and may also revoke access through their Google Account settings.',
          ],
        },
        {
          type: 'paragraph',
          text: 'Disconnecting stops future synchronization and clears SheHealy\'s stored OAuth credentials and selected-calendar details. It does not necessarily remove events that were already created in Google Calendar; the healer remains responsible for reviewing or deleting those existing events where appropriate. Appointment records retained independently within SheHealy remain governed by these Terms and the SheHealy Privacy Policy.',
        },
        {
          type: 'paragraph',
          text: 'Google Calendar is a third-party service provided by Google. Its availability, security, authorization process, and service changes are outside SheHealy\'s control and are subject to Google\'s applicable terms and policies. SheHealy does not guarantee uninterrupted synchronization and is not responsible for delays or failures caused by Google, internet connectivity, expired or revoked authorization, calendar permissions, or changes made directly in Google Calendar. Healers should verify critical appointment details within the SheHealy healer portal.',
        },
        {
          type: 'paragraph',
          text: 'SheHealy handles information received from Google APIs as described in the SheHealy Privacy Policy and in accordance with the Google API Services User Data Policy, including the Limited Use requirements: https://developers.google.com/terms/api-services-user-data-policy.',
        },
      ],
    },
    {
      heading: '2.11 Emergency Situations',
      blocks: [
        {
          type: 'callout',
          title: 'SheHealy is not an emergency service',
          items: [
            'iCall (India): 9152987821.',
            'Vandrevala Foundation: 1860-2662-345.',
            'AASRA: 9820466627.',
            'Emergency Services: 112.',
            'International: befrienders.org.',
          ],
        },
      ],
    },
    {
      heading: '2.12 Acceptable Use and User-Generated Content',
      blocks: [
        {
          type: 'paragraph',
          text: 'You agree not to post or engage in the following:',
        },
        {
          type: 'list',
          items: [
            'Unlawful activity of any kind.',
            'False information about your identity or health condition.',
            'Abusive, threatening, or hate speech content.',
            'Content infringing third-party copyright or intellectual property.',
            'Spam or unsolicited promotional material.',
            'Attempts to reverse-engineer, scrape, or interfere with the platform or EIVA.',
            'Harassment of healers or other users.',
            'Any attempt to extract emergency clinical services from EIVA.',
          ],
        },
        {
          type: 'paragraph',
          text: 'SheHealy reserves the right to remove non-compliant content and suspend or terminate accounts without notice.',
        },
      ],
    },
    {
      heading: '2.13 Intellectual Property',
      paragraphs: [
        'All content, design, software, and EIVA\'s conversational framework are the intellectual property of SheHealy. You may not copy, reproduce, or use any part of the platform commercially without written consent. A DMCA / notice-and-takedown procedure is available for copyright infringement claims. Contact legal@shehealy.com.',
      ],
    },
    {
      heading: '2.14 Account Responsibility and Suspension',
      blocks: [
        {
          type: 'paragraph',
          text: 'You are responsible for maintaining the confidentiality of your account credentials. Notify us immediately of any unauthorised access at info@shehealy.com.',
        },
        {
          type: 'callout',
          title: 'Account Suspension - Appeal Process',
          items: [
            'SheHealy may suspend or terminate accounts that violate these Terms, provide false information, or engage in harmful conduct.',
            'If your account is suspended, you will be notified by email within 48 hours with the reason for suspension.',
            'You may appeal the suspension within 14 days of notification by emailing info@shehealy.com with subject line "Account Suspension Appeal - [your registered email]".',
            'SheHealy will review your appeal and respond within 10 business days.',
            'During the appeal period, access to paid subscription features will be suspended but not cancelled.',
            'If the appeal is upheld, your account will be fully reinstated. If rejected, you will receive a final written explanation.',
            'Accounts terminated for serious violations, including fraud, harassment of healers, or scraping, are not eligible for appeal.',
          ],
        },
      ],
    },
    {
      heading: '2.15 Limitation of Liability',
      paragraphs: [
        'To the maximum extent permitted by applicable law, SheHealy\'s total liability for any claim arising from platform use shall not exceed the amount you paid us in the three months preceding the claim. We are not liable for indirect, incidental, or consequential damages arising from your use of or inability to use the platform. Nothing in these Terms limits liability for fraud, death, or personal injury caused by our negligence.',
      ],
    },
    {
      heading: '2.16 Payment Gateway Disclaimer',
      blocks: [
        {
          type: 'list',
          items: [
            'SheHealy uses third-party payment processors (Razorpay, Stripe). SheHealy is not responsible for payment gateway downtime, processing errors, or failures caused by third-party payment systems.',
            'If a payment fails due to gateway error, contact info@shehealy.com. We will resolve within 5 business days.',
            'SheHealy does not store your card details. All payment data is handled by the payment processor under their PCI-DSS compliant systems.',
          ],
        },
      ],
    },
    {
      heading: '2.17 Platform Availability',
      blocks: [
        {
          type: 'callout',
          title: 'Platform Availability - Important Notice',
          items: [
            'SheHealy targets 99% platform uptime. This is an operational target and not a contractual guarantee.',
            'Scheduled maintenance will be notified in advance where possible.',
            'SheHealy is not liable for service disruptions caused by third-party services, internet outages, or force majeure events.',
            'No refunds or service credits are issued for downtime below the 99% target unless expressly agreed in a separate service level agreement.',
          ],
        },
      ],
    },
    {
      heading: '2.18 Force Majeure',
      blocks: [
        {
          type: 'paragraph',
          text: 'SheHealy is not liable for failure to perform obligations due to events beyond reasonable control, including:',
        },
        {
          type: 'list',
          items: [
            'Floods, earthquakes, storms, fire, or other natural disasters.',
            'War, armed conflict, terrorism, civil unrest, or government-imposed restrictions.',
            'Cyberattacks, ransomware, or malicious third-party interference with platform infrastructure.',
            'Internet or telecommunications network failures not caused by SheHealy.',
            'Pandemic, epidemic, or government-mandated shutdown.',
          ],
        },
        {
          type: 'paragraph',
          text: 'In force majeure events, SheHealy will notify users promptly and resume services as soon as reasonably practicable.',
        },
      ],
    },
    {
      heading: '2.19 Export Controls and Sanctions',
      blocks: [
        {
          type: 'callout',
          title: 'Export Controls and Sanctions - Important Notice',
          items: [
            'SheHealy\'s services are intended for users in jurisdictions where their use is lawful.',
            'SheHealy does not knowingly provide services to users in jurisdictions subject to applicable sanctions under Indian law, United Nations Security Council resolutions, or US OFAC sanctions lists.',
            'Users are responsible for ensuring that their use of SheHealy complies with all applicable export control laws and sanctions regulations in their jurisdiction.',
            'SheHealy reserves the right to restrict or terminate access from sanctioned jurisdictions without prior notice.',
            'This clause will be reviewed and updated as SheHealy expands internationally to UAE, Singapore, UK, and European markets.',
          ],
        },
      ],
    },
    {
      heading: '2.20 Governing Law and Disputes',
      paragraphs: [
        'These Terms are governed by the laws of India. Disputes shall first be attempted through good faith negotiation. Unresolved disputes shall be subject to arbitration under the Arbitration and Conciliation Act 1996 in India. For EEA users, mandatory local consumer protection rights are not affected.',
      ],
    },
    {
      heading: 'Contact',
      blocks: [
        {
          type: 'list',
          items: [
            'General: info@shehealy.com (actively monitored).',
            'Legal / DMCA / IP: legal@shehealy.com (actively monitored).',
            'Grievance: devesh@shehealy.com.',
          ],
        },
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

export const termsConditionsDocument: LegalDocument = {
  title: 'Terms & Conditions',
  effectiveDate: 'July 13, 2026',
  isPublished: true,
  summary:
    'These terms describe SheHealy subscriptions, consultations, practitioner standards, EIVA, confidentiality, platform availability, and account termination. They are governed by the laws of India and apply to global users of shehealy.com.',
  sections: [
    {
      heading: 'Services Offered',
      blocks: [
        {
          type: 'table',
          headers: ['Plan', 'Features'],
          rows: [
            ['Free Plan', 'Limited EIVA conversations, healer browsing'],
            [
              'Companion Plan',
              'Unlimited EIVA access, 2 consultations/month',
            ],
            [
              'Healer Plan',
              'Unlimited EIVA access, unlimited consultations, full EMR access',
            ],
            [
              'Physical EIVA Waitlist',
              'Registration for future hardware - no charge',
            ],
          ],
        },
        {
          type: 'paragraph',
          text: 'Specific features and pricing are detailed at shehealy.com/pricing.',
        },
      ],
    },
    {
      heading: 'Subscriptions',
      blocks: [
        {
          type: 'list',
          items: [
            'Subscriptions are billed monthly or annually as selected.',
            'Annual plans are billed upfront.',
            'Plans renew automatically unless cancelled before the renewal date.',
            'Pricing is in INR for Indian users; international pricing displayed in applicable currency.',
          ],
        },
      ],
    },
    {
      heading: 'Consultations',
      blocks: [
        {
          type: 'list',
          items: [
            'Consultations are conducted by independently registered healthcare professionals.',
            'SheHealy is a technology intermediary facilitating healer-patient matching and appointment booking. SheHealy does not employ the healers.',
            'Each healer\'s qualifications, registrations, and experience are displayed on their profile.',
            'Consultation sessions are 50-60 minutes unless otherwise specified.',
            'Clinical records are maintained per Indian medical record guidelines (minimum 7 years).',
          ],
        },
      ],
    },
    {
      heading: 'Google Calendar Integration for Healers',
      blocks: [
        {
          type: 'paragraph',
          text: 'Eligible healers may optionally connect a Google Account to synchronize confirmed SheHealy appointments with a calendar selected by the healer. The integration is not required to use the healer portal. By choosing to connect it and approving Google\'s authorization screen, the healer authorizes SheHealy to use the permissions described below for this feature.',
        },
        {
          type: 'list',
          items: [
            'The calendar.calendarlist.readonly scope is used to read calendar identifiers, names, primary-calendar status, and access roles so the healer can select a destination calendar.',
            'The calendar.events scope permits calendar-event access and is used by SheHealy to create, update, move, and delete private events managed by SheHealy for confirmed, rescheduled, or cancelled consultations.',
            'SheHealy does not request the userinfo.email or userinfo.profile scopes and does not use the Google UserInfo API to access the healer\'s Google profile or public personal information.',
            'A synchronized event may include appointment date and time, consultation mode, the healie\'s first name, an applicable in-person location, and a link to the appointment in the healer portal.',
            'The healer must connect only a Google Account and calendar that they are authorized to use and must keep their Google Account secure.',
            'The healer may disable synchronization or disconnect Google Calendar through the healer portal and may also revoke access through their Google Account settings.',
          ],
        },
        {
          type: 'paragraph',
          text: 'Disconnecting stops future synchronization and clears SheHealy\'s stored OAuth credentials and selected-calendar details. It does not necessarily remove events that were already created in Google Calendar; the healer remains responsible for reviewing or deleting those existing events where appropriate. Appointment records retained independently within SheHealy remain governed by these Terms and the SheHealy Privacy Policy.',
        },
        {
          type: 'paragraph',
          text: 'Google Calendar is a third-party service provided by Google. Its availability, security, authorization process, and service changes are outside SheHealy\'s control and are subject to Google\'s applicable terms and policies. SheHealy does not guarantee uninterrupted synchronization and is not responsible for delays or failures caused by Google, internet connectivity, expired or revoked authorization, calendar permissions, or changes made directly in Google Calendar. Healers should verify critical appointment details within the SheHealy healer portal.',
        },
        {
          type: 'paragraph',
          text: 'SheHealy handles information received from Google APIs as described in the SheHealy Privacy Policy and in accordance with the Google API Services User Data Policy, including the Limited Use requirements: https://developers.google.com/terms/api-services-user-data-policy.',
        },
      ],
    },
    {
      heading: 'Practitioner Standards and Responsibilities',
      blocks: [
        {
          type: 'list',
          items: [
            'All healers must maintain valid registration with their respective regulatory body (NMC, RCI, INC, or equivalent) throughout their engagement.',
            'Healers are responsible for maintaining their own professional indemnity/malpractice insurance.',
            'SheHealy verifies registration credentials at onboarding. Healers must notify SheHealy immediately of any change to registration status.',
            'Healers are solely responsible for the clinical care they provide. SheHealy\'s liability does not extend to clinical malpractice by independent practitioners.',
            'SheHealy reserves the right to suspend a healer\'s profile pending investigation of complaints, registration issues, or conduct concerns.',
            'Separate Practitioner Terms & Conditions govern the healer relationship. See shehealy.com/practitioner-terms.',
          ],
        },
      ],
    },
    {
      heading: 'EIVA - AI Companion',
      blocks: [
        {
          type: 'list',
          items: [
            'EIVA is powered by large language model AI technology.',
            'Responses are generated by AI and are not reviewed by a human in real time.',
            'EIVA does not retain memory across sessions by default unless you have consented to session history.',
            'EIVA will always redirect crisis situations to emergency helplines and human professionals.',
            'EIVA responses may be inaccurate - do not rely on them for clinical decisions.',
          ],
        },
      ],
    },
    {
      heading: 'User Conduct in Consultations',
      blocks: [
        {
          type: 'list',
          items: [
            'You agree to attend booked consultations punctually.',
            'Abusive, threatening, or inappropriate conduct toward healers will result in immediate account suspension.',
            'Healers reserve the right to end a consultation and decline future bookings if conduct is inappropriate.',
          ],
        },
      ],
    },
    {
      heading: 'Confidentiality',
      paragraphs: [
        'All consultations and EIVA conversations are confidential except where: (a) there is a serious and imminent risk to your life or others; (b) disclosure is required by a court of law; (c) you have given explicit consent to share. Consistent with Mental Healthcare Act 2017, Section 23 and global clinical ethics standards.',
      ],
    },
    {
      heading: 'Platform Availability - Important Notice',
      blocks: [
        {
          type: 'list',
          items: [
            'SheHealy targets 99% platform uptime. This is an operational target and not a contractual guarantee.',
            'Scheduled maintenance will be notified in advance where possible.',
            'SheHealy is not liable for service disruptions caused by third-party services, internet outages, or force majeure events.',
            'No refunds or service credits are issued for downtime below the 99% target unless expressly agreed in a separate service level agreement.',
          ],
        },
      ],
    },
    {
      heading: 'Account Termination',
      paragraphs: [
        'We reserve the right to suspend or terminate accounts that violate our Terms of Use, provide false information, or engage in harmful conduct. An account suspension appeal process is available - see SheHealy Terms of Use, Section 2.14, for details. You may delete your account at any time by emailing info@shehealy.com.',
      ],
    },
    {
      heading: 'Contact',
      blocks: [
        {
          type: 'list',
          items: ['Email: info@shehealy.com (actively monitored).'],
        },
      ],
    },
  ],
};

export const refundPolicyDocument: LegalDocument = {
  title: 'Refund Policy',
  effectiveDate: 'June 29, 2026',
  isPublished: true,
  summary:
    'This policy explains subscription cancellation, consultation refunds, refund processing timelines, consumer rights, and dispute escalation for SheHealy users. It is governed by the laws of India and applies to global users of shehealy.com.',
  sections: [
    {
      heading: 'Subscription Cancellation',
      blocks: [
        {
          type: 'list',
          items: [
            'You may cancel your subscription at any time from account settings.',
            'Cancellation takes effect at the end of the current billing cycle.',
            'You retain access to paid features until the billing cycle ends.',
            'No partial refunds are issued for unused days in a monthly cycle.',
          ],
        },
      ],
    },
    {
      heading: 'Refunds - Subscriptions',
      blocks: [
        {
          type: 'table',
          headers: ['Situation', 'Refund'],
          rows: [
            [
              'Cancellation within 7 days of first subscription (new users only)',
              'Full refund',
            ],
            [
              'Technical failure preventing access for 48+ hours',
              'Pro-rata refund for affected period',
            ],
            [
              'Cancellation after 7 days',
              'No refund - access continues until period end',
            ],
            ['Annual plan cancelled within 7 days', 'Full refund'],
            [
              'Annual plan cancelled after 7 days',
              'Refund for unused complete months remaining',
            ],
          ],
        },
      ],
    },
    {
      heading: 'Refunds - Consultations',
      blocks: [
        {
          type: 'table',
          headers: ['Situation', 'Refund'],
          rows: [
            ['Cancelled by you 24+ hours before session', 'Full refund'],
            ['Cancelled by you less than 24 hours before session', 'No refund'],
            ['No-show by user', 'No refund'],
            ['Cancelled by healer', 'Full refund'],
            ['Technical failure preventing session', 'Full refund'],
            [
              'Session ended early due to healer',
              'Pro-rata refund or replacement session',
            ],
          ],
        },
      ],
    },
    {
      heading: 'Payment Gateway - Refund Processing',
      blocks: [
        {
          type: 'list',
          items: [
            'SheHealy is not responsible for delays in refund processing caused by third-party payment gateways (Razorpay, Stripe).',
            'Once approved by SheHealy, refunds are submitted to the payment processor within 2 business days.',
            'Actual credit to your account depends on your bank or card issuer - typically 7-10 business days.',
            'If a refund has not appeared after 15 business days, contact your bank before escalating to us.',
          ],
        },
      ],
    },
    {
      heading: 'How to Request a Refund',
      blocks: [
        {
          type: 'callout',
          title: 'Refund Request Process',
          items: [
            'Email: info@shehealy.com (actively monitored).',
            'Subject line: Refund Request - [your registered email].',
            'Include: booking or subscription reference, reason for refund.',
            'Response within 5-7 business days.',
            'Approved refunds processed within 7-10 business days to original payment method.',
          ],
        },
      ],
    },
    {
      heading: 'Physical EIVA Waitlist',
      paragraphs: [
        'Joining the Physical EIVA waitlist is free and carries no financial commitment. No charge is made until a purchase is confirmed.',
      ],
    },
    {
      heading: 'Consumer Rights',
      paragraphs: [
        'Nothing in this policy affects your statutory rights under the Consumer Protection Act 2019 (India) or applicable consumer protection laws in your jurisdiction.',
      ],
    },
    {
      heading: 'Disputes',
      paragraphs: [
        'If you are dissatisfied with a refund decision, contact our Grievance Officer at devesh@shehealy.com. Unresolved disputes may be escalated to the National Consumer Helpline (India): 1800-11-4000.',
      ],
    },
    {
      heading: 'Contact',
      blocks: [
        {
          type: 'list',
          items: ['Email: info@shehealy.com (actively monitored).'],
        },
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
