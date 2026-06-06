import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function HealieLoading() {
  return (
    <PortalScreenLoadingState
      eyebrow="Healie Portal"
      title="Loading your Healie space"
      body="Pulling together your check-ins, reports, conversations, and care follow-up."
    />
  );
}
