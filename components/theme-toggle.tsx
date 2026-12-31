"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Light or dark. `labelled` writes out what it does, for places with room for words.
 * Which icon shows is left to CSS: the class on <html> is set before first paint, so the
 * right one is there from the start.
 */
export function ThemeToggle({ labelled, className }: { labelled?: boolean; className?: string }) {
  const t = useTranslations("ui");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size={labelled ? "default" : "icon"}
      title={labelled ? undefined : t("theme")}
      aria-label={labelled ? undefined : t("theme")}
      className={cn(labelled && "h-auto min-h-11 max-w-full gap-2 px-0 text-start font-normal whitespace-normal hover:bg-transparent hover:text-foreground", className)}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
      {labelled && t("theme")}
    </Button>
  );
}
