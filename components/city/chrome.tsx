import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Search } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LanguageLinks } from "@/components/language-links";
import { Wordmark } from "@/components/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL } from "@/components/github-link";
import { COFFEE_URL } from "@/components/coffee-link";
import { buttonVariants } from "@/components/ui/button";
import { BRANDS } from "@/lib/brands";
import { cn } from "@/lib/utils";

/**
 * The header of every page except search, which has its own. A phone keeps the two
 * things people need at the top, their language and the way to a store, both in words.
 * The rest is in the footer. Pass `search={false}` where the page itself opens with a search.
 */
export function CityHeader({ search = true }: { search?: boolean }) {
  const t = useTranslations("ui");
  const d = useTranslations("directory");
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div className="page-width flex min-h-15 items-center gap-2 py-2">
        <Wordmark />
        <nav className="ms-4 hidden items-center text-sm font-medium whitespace-nowrap text-muted-foreground lg:flex">
          <HeaderLink href="/thrift-stores">{d("browseCities")}</HeaderLink>
          <HeaderLink href="/how-we-score" className="hidden xl:inline-flex">{t("howScoreStores")}</HeaderLink>
        </nav>
        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <LanguageSwitcher />
          <ThemeToggle className="hidden sm:inline-flex" />
          {search && (
            <Link href="/search" className={cn(buttonVariants(), "px-3.5 sm:px-4")}>
              <Search aria-hidden />
              <span className="sm:hidden">{t("search")}</span>
              <span className="hidden sm:inline">{t("launch")}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function HeaderLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <Link href={href} className={cn("inline-flex min-h-11 items-center rounded-lg px-3 transition-colors hover:text-foreground", className)}>{children}</Link>;
}

/** The footer of every page except search: the directories, how it all works, and who the data comes from. */
export function CityFooter() {
  const t = useTranslations("ui");
  const d = useTranslations("directory");
  const p = useTranslations("pages");
  return (
    <footer className="border-t border-border text-sm text-muted-foreground">
      <div className="page-width pt-10 pb-8 sm:pt-12">
        <div className="grid gap-x-8 gap-y-8 min-[22rem]:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="min-[22rem]:col-span-2 lg:col-span-1">
            <Wordmark className="-mt-2" />
            <p className="mt-2 max-w-xs leading-relaxed">{d("independent")}</p>
            <ThemeToggle labelled className="mt-1 sm:hidden" />
          </div>
          <FooterGroup title={t("footerBrowse")}>
            <FooterLink href="/thrift-stores">{d("browseCities")}</FooterLink>
            {BRANDS.map(brand => <FooterLink key={brand.id} href={`/${brand.id}`}><bdi>{brand.name}</bdi></FooterLink>)}
          </FooterGroup>
          <FooterGroup title={t("footerAbout")}>
            <FooterLink href="/how-we-score">{t("howScoreStores")}</FooterLink>
            <FooterLink href="/privacy">{d("privacy")}</FooterLink>
            <FooterLink href="/terms">{d("terms")}</FooterLink>
            <FooterLink external href={REPO_URL}>{t("github")}</FooterLink>
            <FooterLink external href={COFFEE_URL}>{t("coffee")}</FooterLink>
          </FooterGroup>
          <FooterGroup title={p("sources")}>
            <FooterLink external href="https://www.alltheplaces.xyz/"><bdi>AllThePlaces</bdi></FooterLink>
            <FooterLink external href="https://www.openstreetmap.org/copyright"><bdi>OpenStreetMap</bdi></FooterLink>
            <FooterLink external href="https://www.census.gov/programs-surveys/acs">{p("census")}</FooterLink>
          </FooterGroup>
        </div>
        <p className="mt-8 max-w-[80ch] leading-relaxed">{t("footer")}</p>
        <nav aria-label={t("language")} className="mt-6 flex flex-wrap gap-x-5 border-t border-border pt-3">
          <LanguageLinks />
        </nav>
      </div>
    </footer>
  );
}

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p aria-hidden className="font-medium text-foreground">{title}</p>
      <ul className="mt-1">{children}</ul>
    </nav>
  );
}

function FooterLink({ href, external, children }: { href: string; external?: boolean; children: ReactNode }) {
  const className = "inline-flex min-h-11 items-center py-1 underline-offset-4 hover:text-foreground hover:underline sm:min-h-9";
  return <li>{external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
    : <Link href={href} prefetch={false} className={className}>{children}</Link>}</li>;
}
