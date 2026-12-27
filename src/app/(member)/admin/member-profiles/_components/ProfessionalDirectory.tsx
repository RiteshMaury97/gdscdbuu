"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type ProfessionalMember = {
  name: string;
  role: string;
  publicUrl: string;
  headline: string;
  completion: number;
  linkedinAdded: boolean;
  missing: string[];
};

export default function ProfessionalDirectory({ members }: { members: ProfessionalMember[] }) {
  const [search, setSearch] = useState("");
  const visible = useMemo(() => members.filter((member) => `${member.name} ${member.role} ${member.headline}`.toLowerCase().includes(search.trim().toLowerCase())), [members, search]);
  return <section className="mt-7"><label className="block max-w-md text-sm font-medium">Search members<input value={search} onChange={(event) => setSearch(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-card px-4 py-3" placeholder="Name, role or headline" /></label>{visible.length ? <ul className="mt-5 grid gap-3 md:grid-cols-2">{visible.map((member, index) => <li key={`${member.name}-${index}`} className="rounded-2xl border border-line bg-card p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{member.name}</h2><p className="mt-1 text-sm text-mute">{member.headline || member.role}</p></div><span className="rounded-full bg-wash px-3 py-1 text-xs">{member.completion}% complete</span></div><p className="mt-4 text-sm">LinkedIn: {member.linkedinAdded ? "Profile link added" : "Not added"}</p>{member.missing.length > 0 && <p className="mt-2 text-sm text-mute">Missing: {member.missing.join(", ")}</p>}{member.publicUrl && <Link href={member.publicUrl} className="mt-3 inline-block text-sm font-medium text-gblue underline">Preview public profile</Link>}</li>)}</ul> : <p className="mt-5 rounded-2xl border border-line p-6 text-mute">No profiles match this search or team scope.</p>}<p className="mt-4 text-xs text-mute">Members manage personal fields. Official team role and department are managed in <Link className="underline" href="/admin/members/team">Team management</Link>.</p></section>;
}
