import RequireAuthenticatedSession from '@/src/components/RequireAuthenticatedSession';
import AdminDoctorReviewPage from '@/src/components/AdminDoctorReviewPage';

export default function AdminDoctorsRoute() {
  return (
    <RequireAuthenticatedSession nextPath="/admin/doctors">
      <AdminDoctorReviewPage />
    </RequireAuthenticatedSession>
  );
}
