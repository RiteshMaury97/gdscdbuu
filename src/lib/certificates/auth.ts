import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { User } from "firebase/auth";

export async function isCertificateAdmin(user: User) {
  const snap = await getDoc(doc(db, "users", user.uid));
  return ["admin", "lead"].includes(String(snap.data()?.role));
}
