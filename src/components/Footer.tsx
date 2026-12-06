import Link from "next/link";
import Brackets from "./Brackets";
export default function Footer() {
  return (
    <footer className="mt-24 border-t border-black/10 bg-wash">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Brackets className="h-6" />
          <p className="text-sm text-mute">
            Google Developer Group on Campus, DBUU
          </p>
        </div>
        <div className="flex gap-5 text-sm text-mute">
          <Link href="/events" className="hover:text-gblue">
            Events
          </Link>
          <Link href="/newsletter" className="hover:text-gblue">
            Newsletter
          </Link>
          <Link href="/faq" className="hover:text-gblue">
            FAQ
          </Link>
        </div>
      </div>
      <div className="flex h-1.5">
        <i className="flex-1 bg-gblue" />
        <i className="flex-1 bg-gred" />
        <i className="flex-1 bg-gyellow" />
        <i className="flex-1 bg-ggreen" />
      </div>
    </footer>
  );
}
