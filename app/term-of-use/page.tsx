import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { termsDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function TermOfUsePage() {
  return <LegalDocumentPage document={termsDocument} />;
}
