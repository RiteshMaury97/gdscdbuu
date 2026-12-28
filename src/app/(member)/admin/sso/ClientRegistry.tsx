"use client";
import { useActionState } from "react";
import type { SsoClient } from "@/lib/sso/clients.server";
import {
  createClientAction,
  rotateClientSecretAction,
  updateClientAction,
} from "./actions";

const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-mute";
const buttonClass =
  "inline-flex min-h-10 items-center justify-center rounded-full border border-line px-4 py-2 text-sm font-medium transition-colors hover:bg-wash disabled:cursor-not-allowed disabled:opacity-60";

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
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">
              Register a platform client
            </h2>
            <p className="mt-1 text-sm text-mute">
              Add an approved app and its exact redirect addresses.
            </p>
          </div>
          <span className="text-xs text-mute">
            Client secrets are shown once
          </span>
        </div>
        <form action={createAction} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Client ID
            <input
              name="clientId"
              required
              pattern="[a-z0-9_-]{3,64}"
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Platform
            <select name="platform" className={inputClass}>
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
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Scopes
            <input
              name="scopes"
              defaultValue="openid profile email"
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Redirect URIs, one per line
            <textarea
              name="redirectUris"
              required
              className={`${inputClass} min-h-28 resize-y`}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Logout URIs, one per line
            <textarea
              name="logoutRedirectUris"
              required
              className={`${inputClass} min-h-28 resize-y`}
            />
          </label>
          <button
            disabled={creating}
            className="min-h-10 w-fit rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue disabled:opacity-60"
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
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Registered clients</h2>
            <p className="mt-1 text-sm text-mute">
              Review platform access and callback configuration.
            </p>
          </div>
          <span className="rounded-full bg-wash px-3 py-1 text-xs text-mute">
            {clients.length} {clients.length === 1 ? "client" : "clients"}
          </span>
        </div>
        {clients.map((client) => (
          <article
            key={client.clientId}
            className="rounded-2xl border border-line bg-card p-4 sm:p-5"
          >
            <form
              action={updateClientAction}
              className="grid gap-4 md:grid-cols-2"
            >
              <input type="hidden" name="clientId" value={client.clientId} />
              <h3 className="font-semibold">
                {client.applicationName}
                <span className="mt-1 block text-xs font-normal text-mute">
                  {client.clientId} ·{" "}
                  {client.platform === "gdg"
                    ? "GDG"
                    : "AWS Student Builder Group"}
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
                  className={`${inputClass} min-h-24 resize-y`}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Logout URIs
                <textarea
                  name="logoutRedirectUris"
                  defaultValue={client.logoutRedirectUris.join("\n")}
                  className={`${inputClass} min-h-24 resize-y`}
                />
              </label>
              <label className="grid gap-1 text-sm">
                Scopes
                <input
                  name="scopes"
                  defaultValue={client.scopes.join(" ")}
                  className={inputClass}
                />
              </label>
              <button className={buttonClass}>Save client</button>
            </form>
            <form action={rotateAction} className="mt-3">
              <input type="hidden" name="clientId" value={client.clientId} />
              <button disabled={rotating} className={buttonClass}>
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
