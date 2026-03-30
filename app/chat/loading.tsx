import { ChatScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function ChatLoading() {
  return (
    <ChatScreenLoadingState
      eyebrow="Saheli Chat"
      title="Preparing your conversation"
      body="Restoring your session and bringing the latest support context into view."
    />
  );
}
