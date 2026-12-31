import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** The pin from the site icon, so the tab, the home screen and the header show one mark. */
function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className="size-7 shrink-0">
      <rect width="32" height="32" rx="8" className="fill-foreground" />
      <path fillRule="evenodd" className="fill-background" d="M16 7c-3.314 0-6 2.6-6 5.8 0 4.05 4.78 9.2 5.55 10.01a.62.62 0 0 0 .9 0C17.22 22 22 16.85 22 12.8 22 9.6 19.314 7 16 7Zm0 3.6a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Z" />
    </svg>
  );
}

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-foreground", className)}>
      <Mark />
      <span className="text-[1.0625rem] font-semibold tracking-[-0.025em]">Thriftly</span>
    </Link>
  );
}
