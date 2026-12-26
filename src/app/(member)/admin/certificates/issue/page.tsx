import IssueForm from "./_components/IssueForm";
import AdminGate from "../_components/AdminGate";
import { getMasterData } from "@/lib/master-data.server";
export default async function IssueCertificatesPage() {
  const eventTypes = await getMasterData("event-types");
  return (
    <AdminGate>
      <IssueForm eventTypes={eventTypes} />
    </AdminGate>
  );
}
