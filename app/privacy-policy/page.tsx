import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { privacyDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function PrivacyPolicyPage() {
  return <LegalDocumentPage document={privacyDocument} />;
}
