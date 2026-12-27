export type Member = {
  name: string;
  role: string;
  color: "blue" | "red" | "yellow" | "green";
};

export type EventItem = {
  id: string;
  slug: string;
  title: string;
  date: string;
  place: string;
  desc: string;
  tag: string;
  color: "blue" | "red" | "yellow" | "green";
  accent?: string;
  cover?: { url: string; width: number; height: number; fileId?: string };
  status?: "published" | "completed";
};

export const team: Member[] = [
  { name: "Your Name", role: "GDG on Campus Lead", color: "blue" },
  { name: "Member Name", role: "Tech Lead", color: "red" },
  { name: "Member Name", role: "Design Lead", color: "yellow" },
  { name: "Member Name", role: "Events Lead", color: "green" },
  { name: "Member Name", role: "Content Lead", color: "blue" },
  { name: "Member Name", role: "Outreach Lead", color: "red" },
];

export type FaqCategory = "General" | "Joining" | "Events" | "Certificates";
export type Faq = { q: string; a: string; category: FaqCategory };

export const homeTopics = [
  "Android",
  "Flutter",
  "Firebase",
  "Cloud",
  "AI",
] as const;

export const homeIdeas = [
  {
    label: "A mobile app",
    description:
      "Start with Flutter and Firebase: make an app that lists campus events.",
  },
  {
    label: "Something with AI",
    description:
      "Start with AI: make a study helper that answers questions from your notes.",
  },
  {
    label: "A website",
    description:
      "Start with Firebase and Cloud: put your first website online with sign-in.",
  },
] as const;

export const homePillars = [
  {
    title: "Learn",
    description:
      "Study jams and workshops on Android, Flutter, Firebase, Cloud and AI.",
    tone: "blue",
  },
  {
    title: "Build",
    description:
      "Hackathons and project nights where ideas become working apps.",
    tone: "red",
  },
  {
    title: "Connect",
    description: "Meet seniors, alumni and Google Developer Experts.",
    tone: "yellow",
  },
  {
    title: "Grow",
    description:
      "Take on new challenges, share what you learn and build your portfolio.",
    tone: "green",
  },
] as const;

export const homeSteps = [
  {
    number: "01",
    title: "Make a profile",
    description: "Create your account and tell us a little about yourself.",
    href: "/register",
    action: "Create an account",
  },
  {
    number: "02",
    title: "Pick an event",
    description:
      "Find a workshop, study jam or project session that interests you.",
    href: "/events",
    action: "Explore events",
  },
  {
    number: "03",
    title: "Show up and build",
    description:
      "Bring your curiosity, meet your peers and make something together.",
    href: "/about",
    action: "About the chapter",
  },
] as const;

export const homeTeamAreas = [
  {
    title: "Technical",
    description: "Run workshops and build chapter projects.",
    tone: "blue",
  },
  {
    title: "Design",
    description: "Create posters, interfaces and visual stories.",
    tone: "red",
  },
  {
    title: "Events",
    description: "Plan sessions, venues and speaker experiences.",
    tone: "yellow",
  },
  {
    title: "Outreach",
    description: "Welcome new members and share what the chapter does.",
    tone: "green",
  },
] as const;

export const homeTerminalCommands = [
  {
    command: "help",
    output: "Commands: about, events, tracks, join, clear",
  },
  {
    command: "about",
    output:
      "A student developer community at Dev Bhoomi Uttarakhand University.",
  },
  {
    command: "tracks",
    output: "Android · Flutter · Firebase · Cloud · AI",
  },
  {
    command: "join",
    output: "Create a profile, choose an event and come build with us.",
  },
] as const;

export const contactTopics = [
  "Joining",
  "Speaking",
  "Partnership",
  "Certificates",
] as const;

export const contactEmail = "gdgdbuu@gmail.com";

export const faqCategories: FaqCategory[] = [
  "General",
  "Joining",
  "Events",
  "Certificates",
];

export const faqs: Faq[] = [
  {
    category: "General",
    q: "What is GDG on Campus?",
    a: "A student community supported by Google Developers where we learn, build and share technology together.",
  },
  {
    category: "Joining",
    q: "Who can join?",
    a: "Any student at DBUU, from any branch or year. No prior experience needed.",
  },
  {
    category: "General",
    q: "Is it free?",
    a: "Yes. All our events and study jams are free for students.",
  },
  {
    category: "Joining",
    q: "How do I become a core team member?",
    a: "Join our events, contribute, and watch the newsletter for open calls each semester.",
  },
  {
    category: "Events",
    q: "How do I register for an event?",
    a: "Sign in, open the event page and press Register. You can see your registrations under My events.",
  },
  {
    category: "Certificates",
    q: "Do we get certificates?",
    a: "Yes, participants receive certificates for workshops and hackathons.",
  },
  {
    category: "Certificates",
    q: "How do I find my certificate?",
    a: "Once it is issued, it appears under My certificates, where you can download or share it.",
  },
];

export const aboutFeatures = [
  {
    icon: "workshop",
    title: "Workshops",
    text: "Hands-on sessions you build along with.",
    tone: "blue",
  },
  {
    icon: "book",
    title: "Study jams",
    text: "Learn a technology together, step by step.",
    tone: "red",
  },
  {
    icon: "mic",
    title: "Speaker sessions",
    text: "Talks from seniors, alumni and experts.",
    tone: "yellow",
  },
  {
    icon: "trophy",
    title: "Hackathons",
    text: "Build something real against the clock.",
    tone: "green",
  },
  {
    icon: "people",
    title: "Project groups",
    text: "Peer-led teams that ship together.",
    tone: "blue",
  },
  {
    icon: "code",
    title: "Web, mobile, cloud, AI",
    text: "Tracks for every interest.",
    tone: "red",
  },
] as const;

export const aboutReasons = [
  {
    number: "01",
    title: "Hands-on experience",
    description: "Learn by building real things, not slides.",
    color: "text-gblue",
  },
  {
    number: "02",
    title: "A network of builders",
    description: "Meet people who share your curiosity.",
    color: "text-gred",
  },
  {
    number: "03",
    title: "Projects you can show",
    description: "We help you ship work that recruiters notice.",
    color: "text-ggreen",
  },
] as const;

export const aboutValues = [
  { label: "Be open", tone: "blue" },
  { label: "Be kind", tone: "red" },
  { label: "Share what you learn", tone: "yellow" },
  { label: "Everyone is welcome", tone: "green" },
] as const;

export const aboutPath = [
  {
    title: "Join",
    description: "Sign in and complete your profile.",
    tone: "blue",
  },
  { title: "Attend", description: "Pick an event and register.", tone: "red" },
  {
    title: "Build",
    description: "Team up and ship a project.",
    tone: "yellow",
  },
  { title: "Lead", description: "Help run the next event.", tone: "green" },
] as const;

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
