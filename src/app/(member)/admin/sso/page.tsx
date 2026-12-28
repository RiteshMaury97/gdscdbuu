import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { listSsoClients } from "@/lib/sso/clients.server";
import { listFirstRegistrations } from "@/lib/sso/sources.server";
import ClientRegistry from "./ClientRegistry";
import CentralSigninTabs from "./CentralSigninTabs";
import FirstRegistrations from "./FirstRegistrations";
import SessionSearch from "./SessionSearch";

export const metadata = { title: "Central sign-in" };
export default async function SsoAdminPage() {
  const user = await requireUser();
  if (!isSuperadmin(user.uid)) redirect("/forbidden");
  const [clients, registrations] = await Promise.all([
    listSsoClients(),
    listFirstRegistrations(),
  ]);
  return (
    <main className="w-full space-y-7 px-4 py-6 sm:px-6 lg:px-8">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex h-1.5" aria-hidden="true">
          <span className="w-1/4 bg-gblue" />
          <span className="w-1/4 bg-gred" />
          <span className="w-1/4 bg-gyellow" />
          <span className="w-1/4 bg-ggreen" />
        </div>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7">
          <div>
            <p className="text-sm font-medium text-gblue">
              Identity administration
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Central sign-in
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-mute sm:text-base">
              Review member origins, manage trusted platform clients, and
              control active sign-in sessions.
            </p>
          </div>
          <span className="w-fit rounded-full border border-line bg-wash px-3 py-1.5 text-xs font-medium text-mute">
            Superadmin controls
          </span>
        </div>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm text-mute">Central member identities</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {registrations.length}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm text-mute">Registered platform clients</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {clients.length}
          </p>
        </div>
      </div>
      <CentralSigninTabs
        registrations={<FirstRegistrations registrations={registrations} />}
        clients={<ClientRegistry clients={clients} />}
        sessions={<SessionSearch />}
      />
    </main>
  );
}
