import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import AdminDoctorReviewPage from '@/src/features/admin/components/AdminDoctorReviewPage';
import ScrollToTopOnMount from '@/src/shared/components/ScrollToTopOnMount';

export default function AdminDoctorsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/doctors">
      <ScrollToTopOnMount />
      <AdminDoctorReviewPage />
    </RequireAuthenticatedSession>
  );
}
