type EventTime =
  | Date
  | string
  | number
  | { toDate: () => Date }
  | null
  | undefined;

export type RegistrationPolicyEvent = {
  status?: string;
  startAt?: EventTime;
  registration?: {
    open?: boolean;
    opensAt?: EventTime;
    closesAt?: EventTime;
    eligibility?: string;
    allowedYears?: number[];
    allowedBranches?: string[];
    capacity?: number | null;
    waitlist?: boolean;
    requireApproval?: boolean;
  };
  counts?: {
    registered?: number;
    waitlisted?: number;
    attended?: number;
  };
};

export type RegistrationDecision = {
  status: "registered" | "pending" | "waitlisted";
  counts: { registered: number; waitlisted: number; attended: number };
};

export function assertRegistrationIsNew(registrationExists: boolean) {
  if (registrationExists)
    throw new Error("You already have a registration for this event.");
}

function timeInMillis(value: EventTime) {
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === "object") return value.toDate().getTime();
  if (typeof value === "string" || typeof value === "number")
    return new Date(value).getTime();
  return Number.NaN;
}

export function decideEventRegistration(input: {
  event: RegistrationPolicyEvent;
  email: string;
  profile: { year: number; branch: unknown };
  now: number;
}): RegistrationDecision {
  const { event, email, profile, now } = input;
  if (event.status !== "published")
    throw new Error("Registration is not available.");

  const registration = event.registration ?? {};
  const start = timeInMillis(event.startAt);
  const opensAt = timeInMillis(registration.opensAt);
  const closesAt = timeInMillis(registration.closesAt);
  if (
    registration.open === false ||
    (registration.opensAt && opensAt > now) ||
    (registration.closesAt && closesAt < now) ||
    start < now
  )
    throw new Error("Registration is closed.");

  if (
    registration.eligibility === "dbuu_only" &&
    !email.toLowerCase().endsWith("@dbuu.ac.in")
  )
    throw new Error("Only DBUU student accounts may register.");

  if (
    registration.eligibility === "restricted" &&
    ((registration.allowedYears?.length &&
      !registration.allowedYears.includes(profile.year)) ||
      (registration.allowedBranches?.length &&
        !registration.allowedBranches.includes(String(profile.branch ?? ""))))
  )
    throw new Error(
      "Your profile does not meet the event eligibility requirements.",
    );

  const counts = event.counts ?? {};
  const registered = Number(counts.registered ?? 0);
  const waitlisted = Number(counts.waitlisted ?? 0);
  const attended = Number(counts.attended ?? 0);
  const capacity = Number(registration.capacity ?? 0);
  const full = Boolean(capacity && registered >= capacity);
  if (full && !registration.waitlist) throw new Error("This event is full.");

  const status = full
    ? "waitlisted"
    : registration.requireApproval
      ? "pending"
      : "registered";
  return {
    status,
    counts: {
      registered: registered + (full ? 0 : 1),
      waitlisted: waitlisted + (full ? 1 : 0),
      attended,
    },
  };
}

export function decrementRegistrationCounts(
  counts: { registered?: number; waitlisted?: number; attended?: number },
  status: string,
) {
  const wasWaitlisted = status === "waitlisted";
  return {
    registered: Math.max(
      0,
      Number(counts.registered ?? 0) - (wasWaitlisted ? 0 : 1),
    ),
    waitlisted: Math.max(
      0,
      Number(counts.waitlisted ?? 0) - (wasWaitlisted ? 1 : 0),
    ),
    attended: Math.max(0, Number(counts.attended ?? 0)),
  };
}

export function promoteWaitlistedCount(counts: {
  registered: number;
  waitlisted: number;
  attended: number;
}) {
  return {
    ...counts,
    registered: counts.registered + 1,
    waitlisted: Math.max(0, counts.waitlisted - 1),
  };
}
