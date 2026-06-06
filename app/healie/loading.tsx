import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function PatientLoading() {
  return (
    <PortalScreenLoadingState
      eyebrow="Patient Portal"
      title="Loading your SheHealy space"
      body="Pulling together your check-ins, reports, conversations, and care follow-up."
    />
  );
}
