import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { listSsoClients } from "@/lib/sso/clients.server";
import ClientRegistry from "./ClientRegistry";
import SessionSearch from "./SessionSearch";

export const metadata = { title: "Central sign-in" };
export default async function SsoAdminPage() {
  const user = await requireUser();
  if (!isSuperadmin(user.uid)) redirect("/forbidden");
  const clients = await listSsoClients();
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-gblue">
          Identity administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Central sign-in</h1>
        <p className="mt-2 text-mute">
          Register exact platform callbacks and review server-side sessions.
        </p>
      </header>
      <ClientRegistry clients={clients} />
      <SessionSearch />
    </main>
  );
}
