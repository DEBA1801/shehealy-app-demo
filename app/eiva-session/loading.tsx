import { ChatScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function EivaSessionLoading() {
  return (
    <ChatScreenLoadingState
      eyebrow="EIVA Session"
      title="Preparing your guided check-in"
      body="Restoring your session and getting your next question ready."
    />
  );
}
