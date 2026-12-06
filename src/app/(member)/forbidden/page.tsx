import Link from "next/link";
export default function ForbiddenPage() {
  return (
    <div className="rounded-2xl bg-white p-10 text-center">
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p className="mt-2 text-mute">
        This section is available to chapter leads and admins.
      </p>
      <Link href="/dashboard" className="mt-4 inline-block text-gblue">
        Return to dashboard
      </Link>
    </div>
  );
}
