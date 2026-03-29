import { AuthLoadingState } from '@/src/components/AppLoadingStates';

export default function AuthLoading() {
  return (
    <AuthLoadingState
      title="Preparing your access"
      body="Checking whether you already have an active SheHealy session."
    />
  );
}
