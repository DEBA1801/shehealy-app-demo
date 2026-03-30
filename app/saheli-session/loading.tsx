import { ChatScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function SaheliSessionLoading() {
  return (
    <ChatScreenLoadingState
      eyebrow="Saheli Session"
      title="Preparing your guided check-in"
      body="Restoring your session and getting your next question ready."
    />
  );
}
