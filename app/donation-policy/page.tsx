import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { donationPolicyDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function DonationPolicyPage() {
  return <LegalDocumentPage document={donationPolicyDocument} />;
}
