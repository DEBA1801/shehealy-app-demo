import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import HealerProfilePage from '@/src/features/healer/components/HealerProfilePage';

export default function HealerProfileRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/healer/profile" authType="healer">
      <ScrollToTopOnMount />
      <HealerProfilePage />
    </RequireAuthenticatedSession>
  );
}
