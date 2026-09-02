import LegalDocumentPage from '@/src/features/public/legal/LegalDocumentPage';
import { cookieDocument } from '@/src/features/public/legal/documents';

export const dynamic = 'force-dynamic';

export default function CookiePolicyPage() {
  return <LegalDocumentPage document={cookieDocument} />;
}
