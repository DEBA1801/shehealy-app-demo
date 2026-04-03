import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';
import DoctorWorkQueuePage from '@/src/features/doctor/components/DoctorWorkQueuePage';

export default function DoctorWorkQueueRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/doctor/work-queue" authType="doctor">
      <ScrollToTopOnMount />
      <DoctorWorkQueuePage />
    </RequireAuthenticatedSession>
  );
}
