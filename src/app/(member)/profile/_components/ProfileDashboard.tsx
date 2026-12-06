"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import { useRouter } from "next/navigation";
import {
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { deleteDoc, doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import CertificateLinks from "@/components/CertificateLinks";
import {
  getUserProfile,
  saveUserProfile,
  type EditableProfile,
  type UserProfile,
} from "@/lib/profile";

const INTEREST_OPTIONS = [
  "Web",
  "Android",
  "Flutter",
  "Cloud",
  "AI/ML",
  "Firebase",
  "Design",
  "DSA",
  "Open Source",
];

type EventInfo = { id: string; title: string; date: string; tag: string };
type Errors = Partial<Record<keyof EditableProfile, string>>;

function editable(profile: UserProfile): EditableProfile {
  return {
    displayName: profile.displayName,
    phone: profile.phone,
    enrollmentNo: profile.enrollmentNo,
    course: profile.course,
    branch: profile.branch,
    year: profile.year,
    section: profile.section,
    bio: profile.bio,
    skills: profile.skills,
    interests: profile.interests,
    github: profile.github,
    linkedin: profile.linkedin,
    portfolio: profile.portfolio,
    newsletter: profile.newsletter,
  };
}

function validate(profile: EditableProfile): Errors {
  const errors: Errors = {};
  const name = profile.displayName.trim();
  if (name.length < 2 || name.length > 60)
    errors.displayName = "Enter 2 to 60 characters.";
  if (
    profile.enrollmentNo.trim().length < 2 ||
    profile.enrollmentNo.trim().length > 30
  ) {
    errors.enrollmentNo = "Enter your DBUU enrollment number.";
  }
  if (!profile.course.trim()) errors.course = "Enter your course.";
  if (!profile.branch.trim()) errors.branch = "Enter your branch.";
  if (![1, 2, 3, 4].includes(profile.year))
    errors.year = "Choose a study year.";
  if (
    profile.phone &&
    !/^[6-9]\d{9}$/.test(profile.phone.replace(/\s+/g, ""))
  ) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }
  if (profile.bio.length > 200)
    errors.bio = "Keep your bio under 200 characters.";
  if (profile.skills.length > 10)
    errors.skills = "You can add up to 10 skills.";

  for (const field of ["github", "linkedin", "portfolio"] as const) {
    if (!profile[field]) continue;
    try {
      const url = new URL(profile[field]);
      if (!["https:", "http:"].includes(url.protocol)) throw new Error();
    } catch {
      errors[field] = "Enter a complete link beginning with https://.";
    }
  }
  return errors;
}

function dateLabel(value: UserProfile["createdAt"]) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
  }).format(value.toDate());
}

function Field({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  placeholder,
  maxLength,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 outline-none focus:border-gblue"
      />
      {error && (
        <span id={`${name}-error`} className="block text-sm text-gred">
          {error}
        </span>
      )}
    </label>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function ChipList({ values }: { values: string[] }) {
  if (!values.length)
    return <p className="mt-3 text-sm text-mute">Not added yet.</p>;
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {values.map((value) => (
        <li key={value} className="rounded-full bg-wash px-3 py-1 text-sm">
          {value}
        </li>
      ))}
    </ul>
  );
}

export default function ProfileDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [draft, setDraft] = useState<EditableProfile | null>(null);
  const [events, setEvents] = useState<EventInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [skillInput, setSkillInput] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadProfile = useCallback(async (currentUser: User) => {
    try {
      const result = await getUserProfile(currentUser);
      setProfile(result);
      setError("");
      if (result.eventsAttended.length) {
        const eventResults = await Promise.all(
          result.eventsAttended.map(async (id) => {
            const snapshot = await getDoc(doc(db, "events", id));
            if (!snapshot.exists()) return null;
            const data = snapshot.data();
            return {
              id,
              title: data.title ?? "Event",
              date: data.date ?? "",
              tag: data.tag ?? "Event",
            };
          }),
        );
        setEvents(
          eventResults.filter((item): item is EventInfo => item !== null),
        );
      } else {
        setEvents([]);
      }
    } catch {
      setError(
        "We couldn’t load your profile. Check your connection and Firestore rules, then refresh.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.replace("/login?next=%2Fprofile");
        setLoading(false);
        return;
      }
      setUser(currentUser);
      void loadProfile(currentUser);
    });
  }, [loadProfile, router]);

  const dirty = useMemo(
    () =>
      Boolean(
        profile &&
        draft &&
        JSON.stringify(draft) !== JSON.stringify(editable(profile)),
      ),
    [draft, profile],
  );

  useEffect(() => {
    if (!editing || !dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, editing]);

  useEffect(() => {
    if (!editing || !dirty) return;
    const guardLogout = (event: Event) => {
      if (!window.confirm("You have unsaved changes. Log out anyway?"))
        event.preventDefault();
    };
    window.addEventListener("gdg:before-logout", guardLogout);
    return () => window.removeEventListener("gdg:before-logout", guardLogout);
  }, [dirty, editing]);

  useEffect(() => {
    if (!editing || !dirty) return;
    const warnOnNavigation = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank")
        return;
      if (anchor.href === window.location.href) return;
      if (!window.confirm("You have unsaved changes. Leave this page?")) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    document.addEventListener("click", warnOnNavigation, true);
    return () => document.removeEventListener("click", warnOnNavigation, true);
  }, [dirty, editing]);

  function beginEdit() {
    if (!profile) return;
    setDraft(editable(profile));
    setErrors({});
    setMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    if (dirty && !window.confirm("Discard your unsaved profile changes?"))
      return;
    setDraft(null);
    setErrors({});
    setEditing(false);
  }

  function update<K extends keyof EditableProfile>(
    key: K,
    value: EditableProfile[K],
  ) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !profile || !draft) return;
    const nextErrors = validate(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    setError("");
    setMessage("");
    try {
      await saveUserProfile(user, draft, profile);
      if (draft.displayName !== user.displayName) {
        await updateProfile(user, { displayName: draft.displayName });
      }
      setProfile({ ...profile, ...draft });
      setEditing(false);
      setDraft(null);
      setMessage("Profile saved");
    } catch {
      setError(
        "Your profile couldn’t be saved. Check your internet connection and Firestore rules, then try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    const allowed = window.dispatchEvent(new Event("gdg:before-logout", { cancelable: true }));
    if (!allowed) return;
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut(auth);
    router.replace("/");
  }

  async function toggleNewsletter() {
    if (!user || !profile) return;
    const next = { ...editable(profile), newsletter: !profile.newsletter };
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await saveUserProfile(user, next, profile);
      setProfile({ ...profile, newsletter: next.newsletter });
      setMessage("Newsletter preference saved.");
    } catch {
      setError(
        "We couldn’t update your newsletter preference. Complete your required profile fields and check your Firestore rules.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeAccount() {
    if (
      !user ||
      !profile ||
      !window.confirm("Delete your account and profile? This cannot be undone.")
    )
      return;
    setDeleting(true);
    setError("");
    try {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
        const subscriptionResponse = await fetch("/api/newsletter/member", { method: "DELETE" });
        if (!subscriptionResponse.ok) throw new Error("Could not remove newsletter preferences.");
      await deleteDoc(doc(db, "users", user.uid));
      await deleteUser(user);
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/");
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(
        code === "auth/requires-recent-login"
          ? "For your security, sign in again and retry account deletion."
          : "We couldn’t delete the account. Check your connection and Firestore rules, then try again.",
      );
      setDeleting(false);
    }
  }

  function addSkill(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const skill = skillInput.trim();
    if (
      !draft ||
      !skill ||
      draft.skills.length >= 10 ||
      draft.skills.includes(skill)
    )
      return;
    update("skills", [...draft.skills, skill]);
    setSkillInput("");
  }

  const completion = profile
    ? Math.round(
        [
          profile.displayName.trim().length >= 2,
          profile.enrollmentNo.trim().length > 0,
          profile.course.trim().length > 0,
          profile.branch.trim().length > 0,
          profile.year >= 1 && profile.year <= 4,
        ].filter(Boolean).length * 20,
      )
    : 0;

  if (loading) {
    return (
      <div
        className="mx-auto max-w-6xl space-y-5 px-5 py-10"
        aria-label="Loading profile"
        role="status"
      >
        <div className="h-48 animate-pulse rounded-2xl bg-wash" />
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl bg-wash"
            />
          ))}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="h-56 animate-pulse rounded-2xl bg-wash" />
          <div className="h-56 animate-pulse rounded-2xl bg-wash" />
        </div>
        <span className="sr-only">Loading your profile…</span>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="mx-auto min-h-[55vh] max-w-3xl px-5 py-16 text-center">
        <h1 className="text-2xl font-semibold">Profile unavailable</h1>
        <p role="alert" className="mt-3 text-gred">
          {error || "You’re being redirected to sign in."}
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-full bg-gblue px-5 py-2.5 font-medium text-white"
        >
          Log in
        </Link>
      </div>
    );
  }

  const roleLabel =
    profile.role === "member"
      ? "Member"
      : profile.role[0].toUpperCase() + profile.role.slice(1);
  const courseLine = [
    profile.course,
    profile.branch,
    profile.year ? `Year ${profile.year}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      {completion < 100 && (
        <section
          className="mb-5 rounded-2xl border border-gyellow/50 bg-gyellow/10 p-4 sm:flex sm:items-center sm:justify-between sm:gap-6"
          aria-labelledby="complete-profile-title"
        >
          <div>
            <h2 id="complete-profile-title" className="font-semibold">
              Complete your profile
            </h2>
            <p className="mt-1 text-sm text-mute">
              Add your enrollment number and study details so we can finish
              setting up your member profile.
            </p>
          </div>
          <div className="mt-3 min-w-36 sm:mt-0">
            <div className="flex justify-between text-xs text-mute">
              <span>Profile progress</span>
              <span>{completion}%</span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-white"
              role="progressbar"
              aria-valuenow={completion}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completion"
            >
              <div
                className="h-full rounded-full bg-gyellow transition-[width] motion-reduce:transition-none"
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>
        </section>
      )}

      <section className="relative overflow-hidden rounded-2xl border border-ink/10 bg-white p-5 pt-7 sm:p-8 sm:pt-10">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 flex h-1.5">
          <span className="w-1/4 bg-gblue" />
          <span className="w-1/4 bg-gred" />
          <span className="w-1/4 bg-gyellow" />
          <span className="w-1/4 bg-ggreen" />
        </div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gblue/10 text-3xl font-semibold text-gblue">
            {profile.photoURL ? (
              <ImageKitImage
                src={profile.photoURL}
                alt=""
                width={80}
                height={80}
                className="size-full object-cover"
              />
            ) : (
              profile.displayName.slice(0, 1).toUpperCase() || "?"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold">
                {profile.displayName || "Add your name"}
              </h2>
              <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-medium text-gblue">
                {roleLabel}
              </span>
            </div>
            <p className="mt-1 text-sm text-mute">
              {courseLine || "Add your course and year"}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/80">
              {profile.bio || "Add a short introduction about yourself."}
            </p>
          </div>
          {!editing && (
            <button
              type="button"
              onClick={beginEdit}
              className="w-full rounded-full border border-ink/15 px-5 py-2.5 text-sm font-medium hover:bg-wash sm:w-auto"
            >
              Edit profile
            </button>
          )}
        </div>
      </section>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          ["Events attended", String(profile.eventsAttended.length)],
          ["Certificates", String(profile.certificates.length)],
          ["Projects", "0"],
          ["Member since", dateLabel(profile.createdAt)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5"
          >
            <p className="text-xs text-mute sm:text-sm">{label}</p>
            <p className="mt-2 truncate text-lg font-semibold sm:text-xl">
              {value}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-gred/10 p-3 text-sm text-gred"
        >
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="mt-5 rounded-xl bg-ggreen/10 p-3 text-sm text-ggreen"
        >
          {message}
        </p>
      )}

      {editing && draft ? (
        <form
          onSubmit={submit}
          className="mt-5 rounded-2xl border border-ink/10 bg-white p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Edit your details</h2>
              <p className="mt-1 text-sm text-mute">
                Fields marked with * are required.
              </p>
            </div>
            <span className="text-sm text-mute">
              Changes are private to your account
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              label="Full name *"
              name="displayName"
              value={draft.displayName}
              maxLength={60}
              error={errors.displayName}
              onChange={(value) => update("displayName", value)}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Email</span>
              <input
                disabled
                value={profile.email}
                className="w-full rounded-xl border border-ink/10 bg-wash px-3.5 py-2.5 text-mute"
              />
              <span className="block text-xs text-mute">
                From your Google account
              </span>
            </label>
            <Field
              label="Phone"
              name="phone"
              value={draft.phone}
              maxLength={10}
              error={errors.phone}
              placeholder="10-digit mobile number"
              onChange={(value) => update("phone", value.replace(/\D/g, ""))}
            />
            <Field
              label="Enrollment number *"
              name="enrollmentNo"
              value={draft.enrollmentNo}
              maxLength={30}
              error={errors.enrollmentNo}
              onChange={(value) => update("enrollmentNo", value)}
            />
            <Field
              label="Course *"
              name="course"
              value={draft.course}
              maxLength={80}
              error={errors.course}
              placeholder="e.g. B.Tech"
              onChange={(value) => update("course", value)}
            />
            <Field
              label="Branch *"
              name="branch"
              value={draft.branch}
              maxLength={80}
              error={errors.branch}
              placeholder="e.g. Computer Science"
              onChange={(value) => update("branch", value)}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Year *</span>
              <select
                value={draft.year || ""}
                aria-invalid={Boolean(errors.year)}
                onChange={(event) => update("year", Number(event.target.value))}
                className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 outline-none focus:border-gblue"
              >
                <option value="">Choose year</option>
                {[1, 2, 3, 4].map((year) => (
                  <option key={year} value={year}>
                    {year}
                    {year === 1
                      ? "st"
                      : year === 2
                        ? "nd"
                        : year === 3
                          ? "rd"
                          : "th"}{" "}
                    year
                  </option>
                ))}
              </select>
              {errors.year && (
                <span className="block text-sm text-gred">{errors.year}</span>
              )}
            </label>
            <Field
              label="Section"
              name="section"
              value={draft.section}
              maxLength={30}
              onChange={(value) => update("section", value)}
            />
            <Field
              label="GitHub"
              name="github"
              value={draft.github}
              error={errors.github}
              placeholder="https://github.com/…"
              onChange={(value) => update("github", value)}
            />
            <Field
              label="LinkedIn"
              name="linkedin"
              value={draft.linkedin}
              error={errors.linkedin}
              placeholder="https://linkedin.com/in/…"
              onChange={(value) => update("linkedin", value)}
            />
            <Field
              label="Portfolio"
              name="portfolio"
              value={draft.portfolio}
              error={errors.portfolio}
              placeholder="https://…"
              onChange={(value) => update("portfolio", value)}
            />
          </div>

          <label className="mt-5 block space-y-1.5">
            <span className="text-sm font-medium">Short bio</span>
            <textarea
              rows={3}
              maxLength={200}
              value={draft.bio}
              onChange={(event) => update("bio", event.target.value)}
              className="w-full rounded-xl border border-ink/15 px-3.5 py-2.5 outline-none focus:border-gblue"
            />
            <span className="flex justify-between text-xs text-mute">
              {errors.bio && <span className="text-gred">{errors.bio}</span>}
              <span className="ml-auto">{draft.bio.length}/200</span>
            </span>
          </label>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="skills" className="text-sm font-medium">
                Skills
              </label>
              <input
                id="skills"
                value={skillInput}
                onChange={(event) => setSkillInput(event.target.value)}
                onKeyDown={addSkill}
                placeholder="Type a skill and press Enter"
                className="mt-1.5 w-full rounded-xl border border-ink/15 px-3.5 py-2.5 outline-none focus:border-gblue"
              />
              <p className="mt-1 text-xs text-mute">
                Up to 10 skills. Press Enter to add.
              </p>
              {errors.skills && (
                <p className="mt-1 text-sm text-gred">{errors.skills}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {draft.skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() =>
                      update(
                        "skills",
                        draft.skills.filter((item) => item !== skill),
                      )
                    }
                    className="rounded-full bg-wash px-3 py-1 text-sm hover:bg-gred/10"
                  >
                    {skill} ×
                  </button>
                ))}
              </div>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Interests</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const checked = draft.interests.includes(interest);
                  return (
                    <label
                      key={interest}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${checked ? "border-gblue bg-gblue/10 text-gblue" : "border-ink/15 hover:bg-wash"}`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          update(
                            "interests",
                            checked
                              ? draft.interests.filter(
                                  (item) => item !== interest,
                                )
                              : [...draft.interests, interest],
                          )
                        }
                      />
                      {interest}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-wash p-4">
            <input
              type="checkbox"
              checked={draft.newsletter}
              onChange={(event) => update("newsletter", event.target.checked)}
              className="mt-0.5 size-4 accent-gblue"
            />
            <span>
              <span className="block text-sm font-medium">
                GDG DBUU newsletter
              </span>
              <span className="mt-0.5 block text-xs text-mute">
                Receive chapter updates and opportunities by email.
              </span>
            </span>
          </label>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || !dirty}
              className="rounded-full bg-gblue px-6 py-2.5 font-medium text-white hover:bg-gblue/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              className="rounded-full border border-ink/15 px-6 py-2.5 font-medium hover:bg-wash disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
          <div className="space-y-5">
            <Section title="About">
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink/80">
                {profile.bio || "No bio added yet."}
              </p>
              <h3 className="mt-5 text-sm font-medium">Skills</h3>
              <ChipList values={profile.skills} />
              <h3 className="mt-5 text-sm font-medium">Interests</h3>
              <ChipList values={profile.interests} />
            </Section>
            <Section title="Education">
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                <div>
                  <dt className="text-mute">Course</dt>
                  <dd className="mt-1 font-medium">
                    {profile.course || "Not added"}
                  </dd>
                </div>
                <div>
                  <dt className="text-mute">Branch</dt>
                  <dd className="mt-1 font-medium">
                    {profile.branch || "Not added"}
                  </dd>
                </div>
                <div>
                  <dt className="text-mute">Year</dt>
                  <dd className="mt-1 font-medium">
                    {profile.year ? `Year ${profile.year}` : "Not added"}
                  </dd>
                </div>
                <div>
                  <dt className="text-mute">Section</dt>
                  <dd className="mt-1 font-medium">
                    {profile.section || "Not added"}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-mute">Enrollment number</dt>
                  <dd className="mt-1 font-medium">
                    {profile.enrollmentNo || "Not added"}
                  </dd>
                </div>
              </dl>
            </Section>
            <Section title="Links">
              <div className="mt-3 space-y-2 text-sm">
                {(
                  [
                    ["GitHub", profile.github],
                    ["LinkedIn", profile.linkedin],
                    ["Portfolio", profile.portfolio],
                  ] as const
                ).map(([label, href]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <span className="text-mute">{label}</span>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-[70%] truncate font-medium text-gblue hover:underline"
                      >
                        {href.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-mute">Not added</span>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          </div>
          <div className="space-y-5">
            <Section title="Contact details">
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-mute">Email</dt>
                  <dd className="mt-1 break-all font-medium">
                    {profile.email || "Not available"}
                  </dd>
                </div>
                <div>
                  <dt className="text-mute">Phone</dt>
                  <dd className="mt-1 font-medium">
                    {profile.phone || "Not added"}
                  </dd>
                </div>
              </dl>
            </Section>
            <Section title="Events attended">
              {events.length ? (
                <ul className="mt-3 divide-y divide-ink/10">
                  {events.map((event) => (
                    <li
                      key={event.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium">{event.title}</p>
                        <p className="mt-1 text-xs text-mute">
                          {event.date || "Date not available"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-gblue/10 px-2.5 py-1 text-xs text-gblue">
                        {event.tag}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-mute">
                  Events you attend will appear here.
                </p>
              )}
            </Section>
            <Section title="Certificates">
              {profile.certificates.length ? (
                <ul className="mt-3 space-y-3">
                  {profile.certificates.map((certificate, index) => (
                    <li
                      key={`${certificate.title}-${index}`}
                      className="border-b border-ink/10 pb-3 last:border-0 last:pb-0"
                    >
                      <p className="text-sm font-medium">{certificate.title}</p>
                      <p className="mt-1 text-xs text-mute">
                        {certificate.date}
                      </p>
                      <CertificateLinks
                        certId={certificate.certId}
                        fallbackUrl={certificate.url}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-mute">
                  Your certificates will appear here.
                </p>
              )}
            </Section>
            <Section title="Account settings">
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm">GDG DBUU newsletter</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.newsletter}
                  disabled={saving}
                  onClick={toggleNewsletter}
                  className={`relative h-6 w-11 rounded-full transition-colors motion-reduce:transition-none ${profile.newsletter ? "bg-gblue" : "bg-ink/20"}`}
                >
                  <span
                    className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${profile.newsletter ? "translate-x-[1.35rem]" : "translate-x-0.5"}`}
                  />
                </button>
              </div>
              <p className="mt-1 text-xs text-mute">
                {profile.newsletter
                  ? "You’ll receive chapter updates by email."
                  : "Newsletter updates are turned off."}
              </p>
              <button
                type="button"
                onClick={logout}
                className="mt-4 block text-sm font-medium text-gblue hover:underline"
              >
                Log out
              </button>
              <div className="mt-5 border-t border-ink/10 pt-4">
                <h3 className="text-sm font-semibold text-gred">
                  Delete account
                </h3>
                <p className="mt-1 text-xs leading-5 text-mute">
                  Permanently remove your profile and sign-in account.
                </p>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={removeAccount}
                  className="mt-3 rounded-full border border-gred/40 px-4 py-2 text-sm text-gred hover:bg-gred/10 disabled:opacity-50"
                >
                  {deleting ? "Deleting…" : "Delete account"}
                </button>
              </div>
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
