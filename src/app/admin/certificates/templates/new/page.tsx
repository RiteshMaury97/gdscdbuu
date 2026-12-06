import TemplateEditor from "../../_components/TemplateEditor";
import AdminGate from "../../_components/AdminGate";
export default function NewCertificateTemplatePage() {
  return (
    <AdminGate>
      <TemplateEditor />
    </AdminGate>
  );
}
