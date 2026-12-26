import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";
import { isMasterDataCategory, masterDataCategories } from "@/lib/master-data";
import { getMasterData } from "@/lib/master-data.server";
import MasterDataEditor from "../_components/MasterDataEditor";

export default async function MasterDataCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) redirect("/dashboard");
  const { category: value } = await params;
  if (!isMasterDataCategory(value)) notFound();
  const category = value;
  const definition = masterDataCategories[category];
  const items = await getMasterData(category);
  return (
    <div className="space-y-6">
      <header>
        <Link href="/admin/master-data" className="text-sm text-gblue">
          All master data
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">{definition.title}</h1>
        <p className="mt-2 text-sm text-mute">{definition.description}</p>
      </header>
      <MasterDataEditor category={category} initialItems={items} />
    </div>
  );
}
