import IssueForm from "./_components/IssueForm";
import AdminGate from "../_components/AdminGate";
export default function IssueCertificatesPage() {
  return (
    <AdminGate>
      <IssueForm />
    </AdminGate>
  );
}
