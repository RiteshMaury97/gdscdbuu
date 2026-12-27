import { FieldPath } from "firebase-admin/firestore";
import { requireRole } from "@/lib/auth/server";
import { getAdminFirestore } from "@/lib/auth/server";
import {
  SubscriberAdmin,
  type SubscriberRow,
} from "./_components/SubscriberAdmin";

export default async function AdminSubscribersPage() {
  const admin = await requireRole(["admin", "lead"]);
  if (!admin) return null;
  const db = getAdminFirestore();
  const [subscribers, campaigns, quota, templates] = await Promise.all([
    db
      .collection("platforms/gdg/subscribers")
      .orderBy(FieldPath.documentId())
      .limit(500)
      .get(),
    db
      .collection("platforms/gdg/campaigns")
      .orderBy("createdAt", "desc")
      .limit(30)
      .get(),
    db
      .collection("platforms/gdg/mailQuota")
      .doc(new Date().toISOString().slice(0, 10))
      .get(),
    db
      .collection("platforms/gdg/mailTemplates")
      .orderBy("updatedAt", "desc")
      .limit(50)
      .get(),
  ]);
  const rows: SubscriberRow[] = subscribers.docs.map((doc) => {
    const data = doc.data();
    const date = (value: unknown) =>
      value && typeof (value as { toDate?: unknown }).toDate === "function"
        ? (value as { toDate: () => Date }).toDate().toISOString()
        : null;
    return {
      id: doc.id,
      email: String(data.email ?? ""),
      name: String(data.name ?? ""),
      status: String(data.status ?? "pending"),
      source: String(data.source ?? "website"),
      uid: String(data.uid ?? ""),
      createdAt: date(data.createdAt),
      lastEmailedAt: date(data.lastEmailedAt),
    };
  });
  const sent = Number(quota.data()?.sent ?? 0);
  const limit = Number(quota.data()?.limit ?? 400);
  const campaignRows = campaigns.docs.map((doc) => ({
    id: doc.id,
    subject: String(doc.data().subject ?? "Untitled"),
    status: String(doc.data().status ?? "draft"),
    recipients: Number(doc.data().totals?.recipients ?? 0),
    sent: Number(doc.data().totals?.sent ?? 0),
    failed: Number(doc.data().totals?.failed ?? 0),
  }));
  const templateRows = templates.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      name: String(data.name ?? "Saved template"),
      subject: String(data.subject ?? ""),
      heading: String(data.heading ?? ""),
      body: String(data.body ?? ""),
      buttonText: String(data.buttonText ?? ""),
      buttonLink: String(data.buttonLink ?? ""),
      headerColor: String(data.headerColor ?? "#1a73e8"),
    };
  });
  return (
    <SubscriberAdmin
      initialRows={rows}
      campaigns={campaignRows}
      templates={templateRows}
      stats={{ sent, limit }}
    />
  );
}
