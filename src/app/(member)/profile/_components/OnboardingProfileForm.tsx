"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FileDropzone from "@/components/FileDropzone";
import type { StoredImage } from "@/lib/imagekit/types";

export default function OnboardingProfileForm({
  uid,
  name,
  bio: initialBio,
  skills: initialSkills,
  linkedin: initialLinkedin,
  photo: initialPhoto,
}: {
  uid: string;
  name: string;
  bio: string;
  skills: string[];
  linkedin: string;
  photo: StoredImage | null;
}) {
  const router = useRouter();
  const [bio, setBio] = useState(initialBio);
  const [skills, setSkills] = useState(initialSkills.join(", "));
  const [linkedin, setLinkedin] = useState(initialLinkedin);
  const [photo, setPhoto] = useState(initialPhoto);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile/onboarding/complete", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bio,
          skills: skills
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          linkedin,
          ...(photo ? { photo } : {}),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok)
        throw new Error(result.error || "Profile could not be saved.");
      setMessage("Profile complete. Your member workspace is ready.");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Profile could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="text-sm font-medium text-gblue">One last step</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          Complete your profile
        </h1>
        <p className="mt-2 text-sm leading-6 text-mute">
          Add a short introduction, your skills and a LinkedIn profile. Your
          name and account details are managed by the GDG team.
        </p>
      </header>
      <form
        onSubmit={(event) => void save(event)}
        className="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-7"
      >
        <label className="block text-sm font-medium text-ink">
          Name
          <input
            readOnly
            value={name}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-wash px-3"
          />
        </label>
        <div className="space-y-2">
          <p className="text-sm font-medium text-ink">Profile photo</p>
          <FileDropzone
            folder={`/gdg-dbuu/profiles/${uid}`}
            fileName={`profile-${uid}`}
            label="Upload profile photo"
            value={photo}
            onUploaded={setPhoto}
          />
          <p className="text-xs text-mute">PNG, JPG or WebP. Up to 5 MB.</p>
        </div>
        <label className="block text-sm font-medium text-ink">
          Bio
          <textarea
            required
            minLength={10}
            maxLength={200}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={4}
            className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          Skills{" "}
          <span className="font-normal text-mute">
            (comma separated, up to 10)
          </span>
          <input
            value={skills}
            onChange={(event) => setSkills(event.target.value)}
            maxLength={400}
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="block text-sm font-medium text-ink">
          LinkedIn profile
          <input
            type="url"
            value={linkedin}
            onChange={(event) => setLinkedin(event.target.value)}
            maxLength={300}
            placeholder="https://www.linkedin.com/in/…"
            className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <button
          disabled={busy}
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save and continue"}
        </button>
        {message && (
          <p role="status" className="text-sm text-ink">
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
