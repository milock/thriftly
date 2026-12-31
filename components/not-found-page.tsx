"use client";

import dynamic from "next/dynamic";

/** The page itself is a separate download, so the pages people meant to visit do not carry it. */
export const NotFoundPage = dynamic(() => import("@/components/not-found-view").then(module => module.NotFoundView));
