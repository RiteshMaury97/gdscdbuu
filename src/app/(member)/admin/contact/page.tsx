import { requireRole, getAdminFirestore } from "@/lib/auth/server";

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
      createdAt:
        data.createdAt && typeof data.createdAt.toDate === "function"
          ? data.createdAt.toDate().toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "Just received",
    };
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-mute">
          Messages from the public contact form
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Contact inbox</h1>
        <p className="mt-2 text-sm text-mute">
          Showing the latest {messages.length} messages.
        </p>
      </header>

      {messages.length ? (
        <div className="space-y-4">
          {messages.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-line bg-card p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex rounded-full bg-gblue/10 px-3 py-1 text-sm font-medium text-gblue">
                    {item.topic}
                  </span>
                  <h2 className="mt-3 text-lg font-semibold">{item.name}</h2>
                  <a
                    href={`mailto:${item.email}`}
                    className="text-sm text-gblue underline"
                  >
                    {item.email}
                  </a>
                </div>
                <time className="text-sm text-mute">{item.createdAt}</time>
              </div>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                {item.message}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-8 text-center text-mute">
          No contact messages yet.
        </div>
      )}
    </div>
  );
}
