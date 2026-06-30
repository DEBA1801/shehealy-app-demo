import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { termsConditionsDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function TermsAndConditionsPage() {
  return <LegalDocumentPage document={termsConditionsDocument} />;
}
