import { redirect } from "next/navigation";

export const metadata = { title: "Master data" };

export default function MasterDataPage() {
  redirect("/admin/master-data/event-types");
}
