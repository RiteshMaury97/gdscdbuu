import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { User } from "firebase/auth";
import { isSuperadmin } from "@/lib/admin-access";

export async function isCertificateAdmin(user: User) {
  if (isSuperadmin(user.uid)) return true;
  const snap = await getDoc(doc(db, "platforms/gdg/userAccess", user.uid));
  return ["admin", "lead"].includes(
    String(snap.data()?.organizations?.gdg?.role),
  );
}
