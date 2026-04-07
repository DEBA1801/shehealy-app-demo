import { PortalScreenLoadingState } from '@/src/shared/components/AppLoadingStates';

export default function AdminLoading() {
  return (
    <PortalScreenLoadingState
      eyebrow="Admin Portal"
      title="Loading the admin workspace"
      body="Gathering oversight metrics, operational queues, and case activity."
    />
  );
}
