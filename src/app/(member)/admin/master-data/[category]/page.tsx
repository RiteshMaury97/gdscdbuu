import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { isMasterDataCategory, masterDataCategories } from "@/lib/master-data";
import { getMasterData } from "@/lib/master-data.server";
import MasterDataEditor from "../_components/MasterDataEditor";

type EditableMasterDataItem = { value: string; label: string; used?: boolean };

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
  let items: EditableMasterDataItem[] = await getMasterData(category);
  if (
    category === "study-years" ||
    category === "profile-interests" ||
    category === "team-groups" ||
    category === "event-modes" ||
    category === "event-types"
  ) {
    const db = getAdminFirestore();
    const usage = await Promise.all(
      items.map((item) =>
        category === "study-years"
          ? db
              .collection("platforms/gdg/users")
              .where("year", "==", Number(item.value))
              .limit(1)
              .get()
          : category === "profile-interests"
            ? db
                .collection("platforms/gdg/users")
                .where("interests", "array-contains", item.value)
                .limit(1)
                .get()
            : category === "team-groups"
              ? db
                  .collection("platforms/gdg/teamMembers")
                  .where("group", "==", item.value)
                  .limit(1)
                  .get()
              : db
                  .collection("platforms/gdg/events")
                  .where(
                    category === "event-modes" ? "mode" : "type",
                    "==",
                    item.value,
                  )
                  .limit(1)
                  .get(),
      ),
    );
    items = items.map((item, index) => ({
      ...item,
      used: !usage[index].empty,
    }));
  }
  return (
    <div className="space-y-7">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <Link
            href="/admin/master-data"
            className="text-sm font-medium text-gblue hover:underline"
          >
            All master data
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {definition.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mute sm:text-base">
            {definition.description}
          </p>
        </div>
      </header>
      <MasterDataEditor category={category} initialItems={items} />
    </div>
  );
}
