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
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import ProfileOverview from "@/components/ProfileOverview";
import { formatDate } from "@/lib/date";
import type { MasterDataItem } from "@/lib/master-data";
import {
  getUserProfile,
  saveUserProfile,
  type EditableProfile,
  type UserProfile,
} from "@/lib/profile";
import FileDropzone from "@/components/FileDropzone";
import type { StoredImage } from "@/lib/imagekit/types";
import { profileCompletion } from "@/lib/profile-visibility";

type EventInfo = { id: string; title: string; date: string; tag: string };
type Errors = Partial<Record<keyof EditableProfile, string>>;

function editable(profile: UserProfile): EditableProfile {
  return {
    bio: profile.bio,
    headline: profile.headline,
    skills: profile.skills,
    expertise: profile.expertise,
    projects: profile.projects,
    achievements: profile.achievements,
    education: profile.education,
    linkedin: profile.linkedin,
    github: profile.github,
    portfolio: profile.portfolio,
    professionalVisibility: profile.professionalVisibility,
  };
}

function validate(profile: EditableProfile): Errors {
  const errors: Errors = {};
  if (profile.bio.length > 200)
    errors.bio = "Keep your bio under 200 characters.";
  if (profile.headline.length > 120)
    errors.headline = "Keep your headline under 120 characters.";
  if (
    profile.skills.length > 10 ||
    profile.skills.some((skill) => skill.length > 40)
  ) {
    errors.skills = "Use up to 10 skills, with 40 characters or fewer each.";
  }
  if (profile.linkedin) {
    try {
      const url = new URL(profile.linkedin);
      if (
        url.protocol !== "https:" ||
        !["linkedin.com", "www.linkedin.com"].includes(url.hostname)
      )
        throw new Error();
    } catch {
      errors.linkedin =
        "Enter a LinkedIn URL beginning with https://www.linkedin.com/.";
    }
  }
  if (
    profile.expertise.length > 8 ||
    profile.expertise.some((item) => item.length > 40)
  )
    errors.expertise =
      "Use up to 8 expertise areas, with 40 characters or fewer each.";
  if (
    profile.projects.length > 5 ||
    profile.projects.some((item) => item.length > 160)
  )
    errors.projects =
      "Use up to 5 projects, with 160 characters or fewer each.";
  if (
    profile.achievements.length > 5 ||
    profile.achievements.some((item) => item.length > 160)
  )
    errors.achievements =
      "Use up to 5 achievements, with 160 characters or fewer each.";
  if (profile.education.length > 160)
    errors.education = "Keep education details under 160 characters.";
  for (const [key, value, host] of [
    ["github", profile.github, "github.com"],
    ["portfolio", profile.portfolio, ""],
  ] as const) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (
        url.protocol !== "https:" ||
        (host && ![host, `www.${host}`].includes(url.hostname))
      )
        throw new Error();
    } catch {
      errors[key] =
        `Enter a valid https:// ${key === "github" ? "GitHub" : "portfolio"} URL.`;
    }
  }
  return errors;
}

function dateLabel(value: UserProfile["createdAt"]) {
  if (!value) return "â€”";
  return formatDate(value.toDate());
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
        className="w-full rounded-xl border border-ink/15 bg-card px-3.5 py-2.5 outline-none focus:border-gblue"
      />
      {error && (
        <span id={`${name}-error`} className="block text-sm text-gred">
          {error}
        </span>
      )}
    </label>
  );
}

export default function ProfileDashboard({
  interestOptions,
}: {
  interestOptions: MasterDataItem[];
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [draft, setDraft] = useState<EditableProfile | null>(null);
  const [photo, setPhoto] = useState<StoredImage | null>(null);
  const [events, setEvents] = useState<EventInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [skillInput, setSkillInput] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [publicProfileUrl, setPublicProfileUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async (currentUser: User) => {
    try {
      const result = await getUserProfile(currentUser);
      setProfile(result);
      setPhoto(result.photo ?? null);
      const previewResponse = await fetch("/api/profile/update", {
        credentials: "same-origin",
      });
      const previewResult = (await previewResponse
        .json()
        .catch(() => ({}))) as { profileUrl?: string | null };
      setPublicProfileUrl(
        previewResponse.ok ? (previewResult.profileUrl ?? null) : null,
      );
      setError("");
      if (result.eventsAttended.length) {
        const eventResults = await Promise.all(
          result.eventsAttended.map(async (id) => {
            const snapshot = await getDoc(doc(db, "platforms/gdg/events", id));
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
        "We couldnâ€™t load your profile. Check your connection and Firestore rules, then refresh.",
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
        (JSON.stringify(draft) !== JSON.stringify(editable(profile)) ||
          JSON.stringify(photo) !== JSON.stringify(profile.photo ?? null)),
      ),
    [draft, photo, profile],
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
    setPhoto(profile.photo ?? null);
    setErrors({});
    setMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    if (dirty && !window.confirm("Discard your unsaved profile changes?"))
      return;
    setDraft(null);
    setPhoto(profile?.photo ?? null);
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
      await saveUserProfile(draft, photo);
      setProfile({
        ...profile,
        ...draft,
        photo: photo ?? undefined,
        photoURL: photo?.url ?? "",
      });
      setEditing(false);
      setDraft(null);
      setMessage("Profile saved");
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : "Your profile couldnâ€™t be saved. Check your internet connection and Firestore rules, then try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    const allowed = window.dispatchEvent(
      new Event("gdg:before-logout", { cancelable: true }),
    );
    if (!allowed) return;
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut(auth);
    router.replace("/");
  }

  async function shareProfile() {
    const url = `${window.location.origin}${publicProfileUrl ?? "/team"}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${profile?.displayName ?? "My"} profile`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage("Profile link copied.");
      }
    } catch (cause) {
      if ((cause as { name?: string }).name !== "AbortError")
        setShareMessage("Could not share the profile link.");
    }
  }

  async function removeAccount() {
    if (
      !user ||
      !profile ||
      !window.confirm(
        "Remove your GDG profile? Your shared sign-in stays available if you use another organization.",
      )
    )
      return;
    setDeleting(true);
    setError("");
    try {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      const subscriptionResponse = await fetch("/api/newsletter/member", {
        method: "DELETE",
      });
      if (!subscriptionResponse.ok)
        throw new Error("Could not remove newsletter preferences.");
      const idToken = await user.getIdToken(true);
      const response = await fetch("/api/profile/delete", {
        method: "POST",
        headers: { authorization: `Bearer ${idToken}` },
      });
      if (!response.ok) throw new Error("Could not remove your GDG profile.");
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/");
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(
        code === "auth/requires-recent-login"
          ? "For your security, sign in again and retry account deletion."
          : "We couldnâ€™t delete the account. Check your connection and Firestore rules, then try again.",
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
        <span className="sr-only">Loading your profileâ€¦</span>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="mx-auto min-h-[55vh] max-w-3xl px-5 py-16 text-center">
        <h1 className="text-2xl font-semibold">Profile unavailable</h1>
        <p role="alert" className="mt-3 text-gred">
          {error || "Youâ€™re being redirected to sign in."}
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-full bg-gblue px-5 py-2.5 font-medium text-on-blue"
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
  const checklist = [
    { label: "Add a profile photo", done: Boolean(profile.photo) },
    {
      label: "Add a professional headline",
      done: Boolean(profile.headline.trim()),
    },
    { label: "Write a short bio", done: Boolean(profile.bio.trim()) },
    {
      label: "Add skills or expertise",
      done: Boolean(profile.skills.length || profile.expertise.length),
    },
    {
      label: "Add a professional link",
      done: Boolean(profile.linkedin || profile.github || profile.portfolio),
    },
  ];
  const completion = profileCompletion({
    ...profile,
    photo: profile.photo ?? profile.photoURL,
  });
  const memberSince = dateLabel(profile.createdAt);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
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

      {!editing && (
        <>
          <div className="mb-4 flex justify-end">
            <Link
              href={publicProfileUrl ?? "/team"}
              className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-wash"
            >
              {publicProfileUrl
                ? "Preview public profile"
                : "View public team directory"}
            </Link>
          </div>
          <ProfileOverview
            profile={profile}
            roleLabel={roleLabel}
            memberSince={memberSince}
            events={events}
            interestOptions={interestOptions}
            completion={completion}
            checklist={checklist}
            shareMessage={shareMessage}
            deleting={deleting}
            onEdit={beginEdit}
            onShare={() => void shareProfile()}
            onLogout={() => void logout()}
            onDelete={() => void removeAccount()}
          />
        </>
      )}
      {editing && draft && (
        <form
          onSubmit={submit}
          className="mt-5 rounded-2xl border border-ink/10 bg-card p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Edit your profile</h2>
              <p className="mt-1 text-sm text-mute">
                Add professional details and choose which sections appear on
                your public team profile.
              </p>
            </div>
            <span className="text-sm text-mute">
              Official role and department remain managed by the GDG team.
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Profile photo</span>
              <FileDropzone
                folder={`/gdg-dbuu/profiles/${user.uid}`}
                fileName={`profile-${user.uid}`}
                label="Upload profile photo"
                value={photo}
                onUploaded={setPhoto}
              />
            </label>
            <Field
              label="LinkedIn profile link"
              name="linkedin"
              value={draft.linkedin}
              error={errors.linkedin}
              placeholder="https://www.linkedin.com/in/…"
              onChange={(value) => update("linkedin", value)}
            />
            <p className="text-sm text-mute">
              LinkedIn status:{" "}
              {draft.linkedin ? "Profile link added" : "Not added"}. This does
              not indicate an official LinkedIn connection.
            </p>
            <Field
              label="Professional headline"
              name="headline"
              value={draft.headline}
              error={errors.headline}
              placeholder="e.g. Frontend developer and community builder"
              maxLength={120}
              onChange={(value) => update("headline", value)}
            />
            <Field
              label="GitHub profile"
              name="github"
              value={draft.github}
              error={errors.github}
              placeholder="https://github.com/username"
              onChange={(value) => update("github", value)}
            />
            <Field
              label="Portfolio or website"
              name="portfolio"
              value={draft.portfolio}
              error={errors.portfolio}
              placeholder="https://example.com"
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

          <label className="mt-5 block space-y-1.5">
            <span className="text-sm font-medium">Areas of expertise</span>
            <textarea
              rows={2}
              value={draft.expertise.join("\n")}
              onChange={(event) =>
                update("expertise", event.target.value.split("\n"))
              }
              className="w-full rounded-xl border border-ink/15 bg-card px-3.5 py-2.5 outline-none focus:border-gblue"
              placeholder="One area per line"
            />
            <span className="text-xs text-mute">
              Up to 8 areas, one per line.
            </span>
            {errors.expertise && (
              <span className="block text-sm text-gred">
                {errors.expertise}
              </span>
            )}
          </label>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(["projects", "achievements"] as const).map((key) => (
              <label key={key} className="block space-y-1.5">
                <span className="text-sm font-medium">
                  {key === "projects"
                    ? "Projects and contributions"
                    : "Certifications and achievements"}
                </span>
                <textarea
                  rows={3}
                  value={draft[key].join("\n")}
                  onChange={(event) =>
                    update(key, event.target.value.split("\n"))
                  }
                  className="w-full rounded-xl border border-ink/15 bg-card px-3.5 py-2.5 outline-none focus:border-gblue"
                  placeholder="One item per line"
                />
                {errors[key] && (
                  <span className="block text-sm text-gred">{errors[key]}</span>
                )}
              </label>
            ))}
          </div>
          <Field
            label="Education"
            name="education"
            value={draft.education}
            error={errors.education}
            placeholder="Degree, course or institution (optional)"
            maxLength={160}
            onChange={(value) => update("education", value)}
          />
          <fieldset className="mt-6 rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold">
              Public profile visibility
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries({
                bio: "Biography",
                skills: "Skills and expertise",
                links: "Professional links",
                projects: "Projects and contributions",
                achievements: "Certifications and achievements",
                education: "Education",
              }).map(([key, label]) => {
                const visibilityKey =
                  key as keyof EditableProfile["professionalVisibility"];
                return (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.professionalVisibility[visibilityKey]}
                      onChange={(event) =>
                        update("professionalVisibility", {
                          ...draft.professionalVisibility,
                          [visibilityKey]: event.target.checked,
                        })
                      }
                      className="size-4 accent-gblue"
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>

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
                    {skill} Ã—
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || !dirty}
              className="rounded-full bg-gblue px-6 py-2.5 font-medium text-on-blue hover:bg-gblue/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Savingâ€¦" : "Save changes"}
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
      )}
    </div>
  );
}
