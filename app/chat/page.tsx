import { Suspense } from 'react';

import SaheliChatPage from '@/src/components/SaheliChatPage';

export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <SaheliChatPage />
    </Suspense>
  );
}
