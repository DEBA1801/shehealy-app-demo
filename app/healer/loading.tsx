import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function HealerLoading() {
  return (
    <PortalScreenLoadingState
      eyebrow="Healer Portal"
      title="Loading your professional dashboard"
      body="Preparing your profile, availability, patient updates, and consultation flow."
    />
  );
}
