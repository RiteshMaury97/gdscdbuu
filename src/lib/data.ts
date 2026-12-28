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

export const contactInquiryForms = {
  Joining: {
    description:
      "Interested in joining GDG DBUU and becoming part of our developer community?",
    nameLabel: "Full name",
    emailLabel: "Email address",
    phoneLabel: "Phone / WhatsApp number",
    messageLabel: "Why do you want to join GDG DBUU?",
    fields: [
      { name: "college", label: "College / university", kind: "text", required: true },
      {
        name: "studyYear",
        label: "Current year of study",
        kind: "select",
        required: true,
        options: ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Other"],
      },
      { name: "department", label: "Department / branch", kind: "text", required: true },
      { name: "profile", label: "GitHub / LinkedIn profile", kind: "url", required: false },
      {
        name: "interests",
        label: "What areas are you interested in?",
        kind: "checkboxes",
        required: false,
        options: ["Web development", "Android development", "Cloud computing", "Artificial intelligence & machine learning", "UI/UX design", "Cybersecurity", "Open source", "Other"],
      },
      {
        name: "contribution",
        label: "How would you like to contribute to the community?",
        kind: "checkboxes",
        required: false,
        options: ["Attend events and workshops", "Participate in technical projects", "Volunteer at events", "Contribute to open source", "Help organize community activities"],
      },
      {
        name: "activeParticipation",
        label: "Are you willing to actively participate in community activities?",
        kind: "select",
        required: true,
        options: ["Yes", "No", "Maybe"],
      },
    ],
    note: "Joining does not guarantee an organizing-team position. Organizer selection may involve an interview and evaluation of communication, leadership, teamwork, event-management ability, and willingness to learn. Technical expertise is not required.",
  },
  Speaking: {
    description:
      "Share your knowledge, experience, and expertise with our developer community.",
    nameLabel: "Full name",
    emailLabel: "Email address",
    phoneLabel: "Phone number",
    messageLabel: "Briefly describe your proposed talk or session.",
    fields: [
      { name: "organization", label: "Organization / company / institution", kind: "text", required: false },
      { name: "designation", label: "Current role / designation", kind: "text", required: true },
      { name: "linkedin", label: "LinkedIn profile", kind: "url", required: true },
      { name: "website", label: "Portfolio / website", kind: "url", required: false },
      { name: "talkTopics", label: "What topics would you like to speak about?", kind: "textarea", required: true },
      {
        name: "sessionFormat",
        label: "Preferred session format",
        kind: "select",
        required: true,
        options: ["Technical talk", "Hands-on workshop", "Live coding session", "Panel discussion", "Career guidance / experience sharing"],
      },
      {
        name: "speakingExperience",
        label: "Previous speaking experience",
        kind: "select",
        required: true,
        options: ["Beginner / first-time speaker", "1–3 sessions", "4–10 sessions", "10+ sessions"],
      },
      {
        name: "sessionMode",
        label: "Preferred session mode",
        kind: "select",
        required: true,
        options: ["Online", "Offline", "Either"],
      },
      { name: "additionalInfo", label: "Any additional information?", kind: "textarea", required: false },
    ],
  },
  Partnership: {
    description:
      "Interested in partnering with GDG DBUU for events, workshops, sponsorships, or community initiatives?",
    nameLabel: "Contact person name",
    emailLabel: "Official email address",
    phoneLabel: "Phone number",
    messageLabel: "Describe your proposed collaboration.",
    fields: [
      { name: "organization", label: "Organization / company name", kind: "text", required: true },
      { name: "organizationWebsite", label: "Organization website", kind: "url", required: true },
      { name: "designation", label: "Your designation", kind: "text", required: true },
      {
        name: "partnershipType",
        label: "What type of partnership are you interested in?",
        kind: "select",
        required: true,
        options: ["Event sponsorship", "Technology partnership", "Community collaboration", "Workshop / training collaboration", "Marketing & media partnership", "Internship / career opportunities", "Other"],
      },
      { name: "support", label: "What support or resources can your organization offer?", kind: "textarea", required: false },
      { name: "outcomes", label: "What are your expected outcomes from this partnership?", kind: "textarea", required: true },
      { name: "timeline", label: "Preferred collaboration timeline", kind: "text", required: true },
      { name: "proposalLink", label: "Additional information / proposal link", kind: "url", required: false },
    ],
  },
  Certificates: {
    description:
      "Have questions about participation certificates, event certificates, or community recognition? Share details so we can verify your participation.",
    nameLabel: "Full name",
    emailLabel: "Registered email address",
    phoneLabel: "Phone number",
    messageLabel: "Describe your certificate-related issue.",
    fields: [
      { name: "eventName", label: "Event name", kind: "text", required: true },
      { name: "eventDate", label: "Event date", kind: "date", required: true },
      {
        name: "eventType",
        label: "Event type",
        kind: "select",
        required: false,
        options: ["Workshop", "Technical talk", "Hackathon", "Community event", "Other"],
      },
      {
        name: "participationCategory",
        label: "Your participation category",
        kind: "select",
        required: true,
        options: ["Participant", "Volunteer", "Speaker", "Organizer", "Other"],
      },
      { name: "registrationId", label: "Registration / attendance ID (if available)", kind: "text", required: false },
      {
        name: "attendedComplete",
        label: "Did you attend the complete event?",
        kind: "select",
        required: true,
        options: ["Yes", "No", "Partially"],
      },
      {
        name: "certificateConcern",
        label: "What is your certificate-related concern?",
        kind: "select",
        required: true,
        options: ["Certificate not received", "Name correction", "Certificate download issue", "Participation verification", "Certificate status", "Other"],
      },
      { name: "supportingProof", label: "Upload supporting proof (optional)", kind: "file", required: false },
    ],
    note: "Certificates and recognition depend on eligibility and participation in the relevant activity. They are not guaranteed by joining the community.",
  },
} as const;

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
