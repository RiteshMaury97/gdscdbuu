// Fallback content. Replace with your real details or move to Firestore.
export type EventItem = {
  id: string;
  title: string;
  date: string;
  place: string;
  desc: string;
  tag: string;
  color: "blue" | "red" | "yellow" | "green";
};
export type Member = {
  name: string;
  role: string;
  color: "blue" | "red" | "yellow" | "green";
};

export const fallbackEvents: EventItem[] = [
  {
    id: "1",
    title: "Flutter Study Jam",
    date: "2026-12-20",
    place: "DBUU Seminar Hall",
    desc: "Build and ship your first Flutter app in one afternoon.",
    tag: "Workshop",
    color: "blue",
  },
  {
    id: "2",
    title: "Intro to Firebase",
    date: "2027-01-10",
    place: "Computer Lab 2",
    desc: "Auth, Firestore and hosting from zero.",
    tag: "Workshop",
    color: "yellow",
  },
  {
    id: "3",
    title: "Solution Challenge Kickoff",
    date: "2027-01-24",
    place: "Auditorium",
    desc: "Form teams and pick a UN goal to solve with Google tech.",
    tag: "Hackathon",
    color: "green",
  },
];

export const team: Member[] = [
  { name: "Your Name", role: "GDG on Campus Lead", color: "blue" },
  { name: "Member Name", role: "Tech Lead", color: "red" },
  { name: "Member Name", role: "Design Lead", color: "yellow" },
  { name: "Member Name", role: "Events Lead", color: "green" },
  { name: "Member Name", role: "Content Lead", color: "blue" },
  { name: "Member Name", role: "Outreach Lead", color: "red" },
];

export const faqs = [
  {
    q: "What is GDG on Campus?",
    a: "A student community supported by Google Developers where we learn, build and share technology together.",
  },
  {
    q: "Who can join?",
    a: "Any student at DBUU, from any branch or year. No prior experience needed.",
  },
  {
    q: "Is it free?",
    a: "Yes. All our events and study jams are free for students.",
  },
  {
    q: "How do I become a core team member?",
    a: "Join our events, contribute, and watch the newsletter for open calls each semester.",
  },
  {
    q: "Do we get certificates?",
    a: "Yes, participants receive certificates for workshops and hackathons.",
  },
];

export const dot = {
  blue: "bg-gblue",
  red: "bg-gred",
  yellow: "bg-gyellow",
  green: "bg-ggreen",
} as const;
export const text = {
  blue: "text-gblue",
  red: "text-gred",
  yellow: "text-gyellow",
  green: "text-ggreen",
} as const;
