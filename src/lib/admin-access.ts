export const SUPERADMIN_UID = "XvgBA2ImIDVf8444VvAhucvdFro1";

export function isSuperadmin(uid: string) {
  return uid === SUPERADMIN_UID;
}
