"use client";

import { Component, type ReactNode } from "react";
import { useTranslations } from "next-intl";

class Boundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Map rendering is optional. Errors here must never unmount the list or search. */
export function MapBoundary({children}: {children: ReactNode}) {
  const t = useTranslations("directory");
  return <Boundary fallback={<div className="grid h-full place-content-center bg-muted p-6 text-center"><p role="status" className="type-support max-w-sm text-balance text-muted-foreground">{t("mapUnavailable")}</p></div>}>{children}</Boundary>;
}
