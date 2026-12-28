import NotFoundExperience from "./_components/NotFoundExperience";

export default function NotFound() {
  const pages = [
    { label: "Home", href: "/" },
    { label: "Events", href: "/events" },
    { label: "Team", href: "/team" },
    { label: "About", href: "/about" },
    { label: "FAQ", href: "/faq" },
    { label: "Newsletter", href: "/newsletter" },
    { label: "Certificate studio", href: "/admin/certificates" },
    { label: "Issue certificates", href: "/admin/certificates/issue" },
    { label: "My certificates", href: "/my-certificates" },
  ];

  return <NotFoundExperience pages={pages} />;
}
