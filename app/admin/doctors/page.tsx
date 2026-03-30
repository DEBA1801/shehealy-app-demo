import RequireAuthenticatedSession from '@/src/shared/components/RequireAuthenticatedSession';
import AdminDoctorReviewPage from '@/src/features/admin/components/AdminDoctorReviewPage';

export default function AdminDoctorsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/doctors">
      <AdminDoctorReviewPage />
    </RequireAuthenticatedSession>
  );
}
