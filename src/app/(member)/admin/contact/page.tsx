import { requireRole, getAdminFirestore } from "@/lib/auth/server";
import ContactInbox from "./_components/ContactInbox";

export const dynamic = "force-dynamic";

export default async function AdminContactPage() {
  const admin = await requireRole(["admin", "lead"]);
  if (!admin) return null;

  const snapshot = await getAdminFirestore()
    .collection("contactMessages")
    .orderBy("createdAt", "desc")
    .limit(200)
    .get();

  const messages = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      topic: String(data.topic ?? "Other"),
      name: String(data.name ?? "Unknown"),
      email: String(data.email ?? ""),
      message: String(data.message ?? ""),
      unread: !data.readAt,
      createdAt:
        data.createdAt && typeof data.createdAt.toDate === "function"
          ? data.createdAt.toDate().toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "Just received",
    };
  });

  return <ContactInbox messages={messages} />;
}
