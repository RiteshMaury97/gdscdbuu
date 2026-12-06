import TemplateEditor from "../../_components/TemplateEditor";
import AdminGate from "../../_components/AdminGate";
export default async function EditCertificateTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AdminGate>
      <TemplateEditor templateId={id} />
    </AdminGate>
  );
}
