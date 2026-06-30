import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { refundPolicyDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function RefundPolicyPage() {
  return <LegalDocumentPage document={refundPolicyDocument} />;
}
