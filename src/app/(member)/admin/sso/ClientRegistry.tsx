"use client";
import { useActionState } from "react";
import type { SsoClient } from "@/lib/sso/clients.server";
import {
  createClientAction,
  rotateClientSecretAction,
  updateClientAction,
} from "./actions";

export default function ClientRegistry({ clients }: { clients: SsoClient[] }) {
  const [created, createAction, creating] = useActionState(
    createClientAction,
    undefined,
  );
  const [rotated, rotateAction, rotating] = useActionState(
    rotateClientSecretAction,
    undefined,
  );
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-xl font-semibold">Register a platform client</h2>
        <form action={createAction} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Client ID
            <input
              name="clientId"
              required
              pattern="[a-z0-9_-]{3,64}"
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Platform
            <select
              name="platform"
              className="rounded-xl border border-line bg-card px-3 py-2"
            >
              <option value="gdg">GDG</option>
              <option value="awsSbgl">AWS Student Builder Group</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Application name
            <input
              name="applicationName"
              required
              maxLength={100}
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Scopes
            <input
              name="scopes"
              defaultValue="openid profile email"
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Redirect URIs, one per line
            <textarea
              name="redirectUris"
              required
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Logout URIs, one per line
            <textarea
              name="logoutRedirectUris"
              required
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <button
            disabled={creating}
            className="rounded-full bg-gblue px-5 py-2 font-medium text-on-blue"
          >
            Create client
          </button>
        </form>
        {created?.error && (
          <p role="alert" className="mt-3 text-gred">
            {created.error}
          </p>
        )}
        {created?.secret && (
          <p
            role="status"
            className="mt-3 break-all rounded-xl border border-gyellow p-3"
          >
            Copy this client secret now. It is shown once:{" "}
            <strong>{created.secret}</strong>
          </p>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Registered clients</h2>
        {clients.map((client) => (
          <article
            key={client.clientId}
            className="rounded-2xl border border-line bg-card p-4"
          >
            <form
              action={updateClientAction}
              className="grid gap-3 md:grid-cols-2"
            >
              <input type="hidden" name="clientId" value={client.clientId} />
              <h3 className="font-semibold">
                {client.applicationName}{" "}
                <span className="text-sm text-mute">
                  ({client.clientId}, {client.platform})
                </span>
              </h3>
              <label className="flex items-center gap-2 text-sm">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={client.active}
                />
                Active
              </label>
              <label className="grid gap-1 text-sm">
                Redirect URIs
                <textarea
                  name="redirectUris"
                  defaultValue={client.redirectUris.join("\n")}
                  className="rounded-xl border border-line bg-card px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                Logout URIs
                <textarea
                  name="logoutRedirectUris"
                  defaultValue={client.logoutRedirectUris.join("\n")}
                  className="rounded-xl border border-line bg-card px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                Scopes
                <input
                  name="scopes"
                  defaultValue={client.scopes.join(" ")}
                  className="rounded-xl border border-line bg-card px-3 py-2"
                />
              </label>
              <button className="rounded-full border border-line px-4 py-2">
                Save client
              </button>
            </form>
            <form action={rotateAction} className="mt-3">
              <input type="hidden" name="clientId" value={client.clientId} />
              <button
                disabled={rotating}
                className="rounded-full border border-line px-4 py-2"
              >
                Rotate client secret
              </button>
            </form>
            {rotated?.secret && rotated.clientId === client.clientId && (
              <p role="status" className="mt-2 break-all">
                New secret, shown once: <strong>{rotated.secret}</strong>
              </p>
            )}
            {rotated?.error && (
              <p role="alert" className="mt-2 text-gred">
                {rotated.error}
              </p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
