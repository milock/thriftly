"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * next-themes writes a script into the page that sets the theme before the first paint. It has
 * to be a script only in the server's HTML. When React draws the page in the browser instead, as
 * it does for not-found pages, such a script never runs and React warns about it, so there it is
 * marked as plain data. The provider then sets the theme itself.
 */
const scriptProps = typeof window === "undefined" ? undefined : { type: "application/json" };

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider scriptProps={scriptProps} {...props}>{children}</NextThemesProvider>;
}
