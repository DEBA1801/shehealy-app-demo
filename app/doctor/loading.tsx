import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function DoctorLoading() {
  return (
    <PortalScreenLoadingState
      eyebrow="Doctor Portal"
      title="Loading your professional dashboard"
      body="Preparing your profile, availability, patient updates, and consultation flow."
    />
  );
}
