import "server-only";
import { getAdminFirestore } from "@/lib/auth/server";
import { formatDate } from "@/lib/date";
import { gdgPaths } from "@/lib/firestore-paths";
import {
  getDashboardTeamTaskSummary,
  listMemberProductivityTasks,
  listPersonalTodos,
} from "@/lib/tasks.server";

export type DashboardEvent = {
  id: string;
  title: string;
  date: string;
  place: string;
  href: string;
  interestMatch: boolean;
};

export type DashboardCertificate = {
  certId: string;
  title: string;
  date: string;
  href: string;
};

export type DashboardTask = {
  id: string;
  title: string;
  dueDate: string;
  status: string;
  priority: string;
};

export type DashboardTodo = {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
};

export type ChapterOverview = {
  members: number | null;
  events: number | null;
  certificates: number | null;
  pendingOffers?: number | null;
};

export type DashboardTeamSummary = {
  totalTasks: number;
  totalAssignments: number;
  inProgress: number;
  underReview: number;
  completed: number;
  overdue: number;
};

export type StaffChange = { label: string; date: string };

export type DashboardRoleData = {
  upcomingEvents: DashboardEvent[];
  certificates: DashboardCertificate[];
  latestCertificate?: DashboardCertificate;
  newCertificate?: DashboardCertificate;
  ownTasks?: DashboardTask[] | null;
  todos?: DashboardTodo[] | null;
  chapter?: ChapterOverview;
  teamSummary?: DashboardTeamSummary | null;
  openInvitations?: number | null;
  staffChanges?: StaffChange[] | null;
};

async function safeDashboardRead<T>(label: string, query: () => Promise<T>) {
  try {
    return await query();
  } catch (error) {
    console.error(`Dashboard ${label} query failed.`, error);
    return null;
  }
}

function dateFromEvent(data: Record<string, unknown>) {
  const timestamp = data.startAt as { toDate?: () => Date } | undefined;
  const startAt = timestamp?.toDate?.();
  if (startAt && Number.isFinite(startAt.getTime())) return startAt;
  const date = new Date(String(data.date ?? ""));
  return Number.isFinite(date.getTime()) ? date : null;
}

function toCertificate(doc: FirebaseFirestore.QueryDocumentSnapshot) {
  const data = doc.data();
  return {
    certId: doc.id,
    title: String(data.event ?? "GDG certificate"),
    date: String(data.date ?? "Recently issued"),
    href: `/my-certificates/${encodeURIComponent(doc.id)}`,
  } satisfies DashboardCertificate;
}

export async function getDashboardRoleData(input: {
  uid: string;
  role: string;
  profile: Record<string, unknown>;
}): Promise<DashboardRoleData> {
  const db = getAdminFirestore();
  const interests = Array.isArray(input.profile.interests)
    ? input.profile.interests.map((item) => String(item).toLowerCase())
    : [];
  const [eventRows, certificateRows] = await Promise.all([
    safeDashboardRead("upcoming events", async () => {
      const snapshot = await db
        .collection(gdgPaths.events())
        .where("status", "==", "published")
        .get();
      const now = Date.now();
      return snapshot.docs
        .map((doc) => {
          const data = doc.data();
          const starts = dateFromEvent(data);
          if (!starts || starts.getTime() < now) return null;
          const tags = [
            data.type,
            data.tag,
            ...(Array.isArray(data.tags) ? data.tags : []),
          ]
            .filter((value): value is string => typeof value === "string")
            .map((value) => value.toLowerCase());
          const interestMatch = interests.some((interest) =>
            tags.some(
              (tag) => tag.includes(interest) || interest.includes(tag),
            ),
          );
          return {
            id: doc.id,
            title: String(data.title ?? "Upcoming event"),
            date: formatDate(starts, String(data.timeZone ?? "Asia/Kolkata")),
            startsAt: starts.getTime(),
            place: String(
              (data.venue as { name?: string } | undefined)?.name ??
                data.place ??
                "Details coming soon",
            ),
            href: data.slug
              ? `/events/${encodeURIComponent(String(data.slug))}`
              : "/events",
            interestMatch,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort(
          (first, second) =>
            Number(second.interestMatch) - Number(first.interestMatch) ||
            first.startsAt - second.startsAt,
        )
        .slice(0, 3)
        .map((event) => ({
          id: event.id,
          title: event.title,
          date: event.date,
          place: event.place,
          href: event.href,
          interestMatch: event.interestMatch,
        }));
    }),
    safeDashboardRead("certificates", async () => {
      const [snapshot, seen] = await Promise.all([
        db
          .collection(gdgPaths.certificates())
          .where("recipientUid", "==", input.uid)
          .get(),
        db.doc(`platforms/gdg/certificateSeen/${input.uid}`).get(),
      ]);
      const valid = snapshot.docs
        .filter((doc) => doc.data().status === "valid")
        .sort((first, second) => {
          const millis = (value: unknown) =>
            (value as { toMillis?: () => number } | undefined)?.toMillis?.() ??
            0;
          return (
            millis(second.data().createdAt) - millis(first.data().createdAt)
          );
        });
      const seenIds = new Set(
        Array.isArray(seen.data()?.seenCertIds)
          ? (seen.data()?.seenCertIds as unknown[]).map(String)
          : [],
      );
      return {
        certificates: valid.map(toCertificate),
        unseen: valid.find((doc) => !seenIds.has(doc.id)),
      };
    }),
  ]);

  const certificates = certificateRows?.certificates ?? [];
  const result: DashboardRoleData = {
    upcomingEvents: eventRows ?? [],
    certificates,
    latestCertificate: certificates[0],
    newCertificate: certificateRows?.unseen
      ? toCertificate(certificateRows.unseen)
      : undefined,
  };

  if (input.role !== "member") {
    const [taskRows, todos] = await Promise.all([
      safeDashboardRead("own tasks", () =>
        listMemberProductivityTasks(input.uid),
      ),
      safeDashboardRead("personal todos", () => listPersonalTodos(input.uid)),
    ]);
    result.ownTasks = taskRows
      ? taskRows
          .filter(({ assignment }) => assignment.active)
          .slice(0, 4)
          .map(({ task, assignment }) => ({
            id: task.id,
            title: task.title,
            dueDate: task.dueDate,
            status: assignment.status,
            priority: task.priority,
          }))
      : null;
    result.todos = todos
      ? todos
          .filter((todo) => !todo.archived)
          .slice(0, 4)
          .map((todo) => ({
            id: todo.id,
            title: todo.title,
            dueDate: todo.dueDate,
            completed: todo.completed,
          }))
      : null;
  }

  if (["lead", "admin", "superadmin"].includes(input.role)) {
    const [members, events, certs, offers] = await Promise.all([
      safeDashboardRead("chapter members", () =>
        db.collection(gdgPaths.users()).count().get(),
      ),
      safeDashboardRead("chapter events", () =>
        db
          .collection(gdgPaths.events())
          .where("status", "==", "published")
          .count()
          .get(),
      ),
      safeDashboardRead("chapter certificates", () =>
        db
          .collection(gdgPaths.certificates())
          .where("status", "==", "valid")
          .count()
          .get(),
      ),
      ["admin", "superadmin"].includes(input.role)
        ? safeDashboardRead("pending offers", () =>
            db
              .collection(gdgPaths.offerLetters())
              .where("status", "==", "pending")
              .count()
              .get(),
          )
        : Promise.resolve(null),
    ]);
    result.chapter = {
      members: members?.data().count ?? null,
      events: events?.data().count ?? null,
      certificates: certs?.data().count ?? null,
      ...(offers ? { pendingOffers: offers.data().count } : {}),
    };
  }

  if (input.role === "lead" || input.role === "superadmin") {
    result.teamSummary = await safeDashboardRead("team task summary", () =>
      getDashboardTeamTaskSummary(input.uid, input.role),
    );
  }

  if (input.role === "superadmin") {
    const [invitations, changes] = await Promise.all([
      safeDashboardRead("open invitations", () =>
        db
          .collection(gdgPaths.invitations())
          .where("status", "==", "pending")
          .count()
          .get(),
      ),
      safeDashboardRead("staff changes", async () => {
        const snapshot = await db
          .collection("platforms/gdg/auditLog")
          .orderBy("createdAt", "desc")
          .limit(30)
          .get();
        return snapshot.docs
          .filter((doc) =>
            ["role_changed", "member_suspended", "member_reactivated"].includes(
              String(doc.data().action ?? ""),
            ),
          )
          .slice(0, 5)
          .map((doc) => ({
            label: String(doc.data().action).replaceAll("_", " "),
            date: formatDate(
              (
                doc.data().createdAt as { toDate?: () => Date } | undefined
              )?.toDate?.(),
            ),
          }));
      }),
    ]);
    result.openInvitations = invitations?.data().count ?? null;
    result.staffChanges = changes;
  }

  return result;
}
