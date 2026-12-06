export type Member = {
  name: string;
  role: string;
  color: "blue" | "red" | "yellow" | "green";
};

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
