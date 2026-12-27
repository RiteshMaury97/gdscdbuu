import assert from "node:assert/strict";
import test from "node:test";
import { parsePersonalProfileInput } from "../src/lib/profile-update.ts";
import { applyProfessionalVisibility, canReviewProfessionalProfile, profileCompletion } from "../src/lib/profile-visibility.ts";
import { isSuspendedAccount } from "../src/lib/invitation-policy.ts";

const base = {
  bio: "Building web tools",
  headline: "Frontend developer",
  skills: ["React", "TypeScript"],
  expertise: ["Web development"],
  projects: ["Chapter website"],
  achievements: ["Hackathon finalist"],
  education: "B.Tech Computer Science",
  linkedin: "https://www.linkedin.com/in/sample-user/",
  github: "https://github.com/sample-user",
  portfolio: "https://example.dev/",
  professionalVisibility: {
    bio: true,
    skills: true,
    links: true,
    projects: false,
    achievements: false,
    education: false,
  },
  photo: null,
};

test("normalizes approved professional profile URLs and text lists", () => {
  const parsed = parsePersonalProfileInput(base, "uid-1");
  assert.equal(parsed.portfolio, "https://example.dev");
  assert.deepEqual(parsed.skills, ["React", "TypeScript"]);
  assert.equal(parsed.professionalVisibility.projects, false);
});

test("rejects invalid LinkedIn URLs and unsafe URL schemes", () => {
  assert.throws(() => parsePersonalProfileInput({ ...base, linkedin: "https://linkedin.com/company/example" }, "uid-1"), /LinkedIn profile URL/);
  assert.throws(() => parsePersonalProfileInput({ ...base, github: "javascript:alert(1)" }, "uid-1"), /https/);
  assert.throws(() => parsePersonalProfileInput({ ...base, portfolio: "http://example.dev" }, "uid-1"), /https/);
});

test("rejects attempts to update protected account or official team fields", () => {
  assert.throws(() => parsePersonalProfileInput({ ...base, role: "admin" }, "uid-1"), /Only personal/);
  assert.throws(() => parsePersonalProfileInput({ ...base, email: "private@example.dev" }, "uid-1"), /Only personal/);
  assert.throws(() => parsePersonalProfileInput({ ...base, titleRole: "Lead" }, "uid-1"), /Only personal/);
});

test("profile photo uploads must belong to the signed-in member's folder", () => {
  const photo = {
    url: "https://ik.imagekit.io/example/profile.jpg",
    fileId: "file-1",
    filePath: "/gdg-dbuu/profiles/other-user/profile.jpg",
    name: "profile.jpg",
    width: 200,
    height: 200,
  };
  assert.throws(() => parsePersonalProfileInput({ ...base, photo }, "uid-1"), /Profile photo is invalid/);
});

test("profile completion is calculated from five meaningful optional sections", () => {
  assert.equal(profileCompletion({}), 0);
  assert.equal(profileCompletion({ photo: true, headline: "Dev", bio: "About", skills: ["TS"], linkedin: "https://linkedin.com/in/a" }), 100);
  assert.equal(profileCompletion({ github: "https://github.com/a" }), 20);
});

test("lead professional profile review is restricted to the lead's team group", () => {
  const scoped = { actorRole: "lead", actorUid: "lead-1", memberUid: "member-1", actorGroup: "design", memberGroup: "design" };
  assert.equal(canReviewProfessionalProfile(scoped), true);
  assert.equal(canReviewProfessionalProfile({ ...scoped, memberGroup: "engineering" }), false);
  assert.equal(canReviewProfessionalProfile({ ...scoped, actorGroup: "" }), false);
  assert.equal(canReviewProfessionalProfile({ ...scoped, actorRole: "admin", memberGroup: "engineering" }), true);
});

test("suspended accounts are excluded from professional profile access", () => {
  assert.equal(isSuspendedAccount("suspended", "active"), true);
  assert.equal(isSuspendedAccount("active", "suspended"), true);
  assert.equal(isSuspendedAccount("active", "active"), false);
});

test("private professional sections are removed from the public projection", () => {
  const publicContent = applyProfessionalVisibility(
    { bio: "About", headline: "Developer", skills: ["React"], expertise: ["UI"], projects: ["Project"], achievements: ["Award"], education: "Degree" },
    { bio: false, skills: false, links: false, projects: false, achievements: true, education: false },
  );
  assert.deepEqual(publicContent, {
    bio: "",
    headline: "",
    skills: [],
    expertise: [],
    projects: [],
    achievements: ["Award"],
    education: "",
  });
});
