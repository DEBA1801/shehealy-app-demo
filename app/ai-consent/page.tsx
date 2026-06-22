import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { aiConsentDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function AiConsentPage() {
  return <LegalDocumentPage document={aiConsentDocument} />;
}
