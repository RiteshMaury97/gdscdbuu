import "server-only";
import { getAdminFirestore } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import {
  masterDataCategories,
  type MasterDataCategory,
  type MasterDataItem,
} from "@/lib/master-data";

export async function getMasterData(
  category: MasterDataCategory,
): Promise<MasterDataItem[]> {
  try {
    const snapshot = await getAdminFirestore()
      .doc(gdgPaths.masterDataCategory(category))
      .get();
    const rawItems = snapshot.data()?.items;
    if (!Array.isArray(rawItems))
      return masterDataCategories[category].defaults;
    return rawItems.filter(
      (item): item is MasterDataItem =>
        Boolean(item) &&
        typeof item.value === "string" &&
        typeof item.label === "string" &&
        (item.on === undefined || typeof item.on === "boolean"),
    );
  } catch {
    return masterDataCategories[category].defaults;
  }
}

export async function getMasterDataMap() {
  const entries = await Promise.all(
    Object.keys(masterDataCategories).map(async (key) => {
      const category = key as MasterDataCategory;
      return [category, await getMasterData(category)] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<
    MasterDataCategory,
    MasterDataItem[]
  >;
}
