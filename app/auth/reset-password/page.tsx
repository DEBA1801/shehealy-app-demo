import { Suspense } from 'react';

import { AuthLoadingState } from '@/src/shared/components/AppLoadingStates';
import ResetPasswordPage from '@/src/features/public/auth/ResetPasswordPage';

export default function ResetPasswordRoute() {
  return (
    <Suspense
      fallback={
        <AuthLoadingState
          title="Preparing password reset"
          body="Verifying your reset link and loading the form."
        />
      }
    >
      <ResetPasswordPage />
    </Suspense>
  );
}
