import Link from "next/link";
export default function MemberNotFound() {
  return (
    <div className="rounded-2xl bg-white p-10 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link href="/dashboard" className="mt-4 inline-block text-gblue">
        Back to dashboard
      </Link>
    </div>
  );
}
