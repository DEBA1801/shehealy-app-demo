import { Suspense } from 'react';

import SaheliChatPage from '@/src/components/SaheliChatPage';
import PatientPortalHeader from '@/src/components/PatientPortalHeader';

export default function ChatPage() {
  return (
    <>
      <PatientPortalHeader />
      <Suspense fallback={null}>
        <SaheliChatPage />
      </Suspense>
    </>
  );
}
