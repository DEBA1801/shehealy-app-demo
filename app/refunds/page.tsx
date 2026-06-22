import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { refundDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function RefundsPage() {
  return <LegalDocumentPage document={refundDocument} />;
}
