// Class names shared by server and client parts of the directory.

/** The look of every `PlaceRow` inside. It goes once on the list, because a page can hold hundreds of rows. The whole row is the link. */
export const PLACES = "[&_li]:relative [&_li]:flex [&_li]:min-h-11 [&_li]:items-center [&_li]:justify-between [&_li]:gap-3 [&_li]:py-1.5 [&_li]:break-inside-avoid sm:pointer-fine:[&_li]:min-h-10 [&_li]:active:bg-track [&_li_a]:underline-offset-4 [&_li_a]:after:absolute [&_li_a]:after:inset-0 [&_li]:hover:[&_a]:underline [&_li_span]:shrink-0 [&_li_span]:text-sm [&_li_span]:tabular-nums [&_li_span]:text-muted-foreground";

/** Short names down as many columns as fit. In rem, so larger text gets fewer. */
export const COLUMNS = "columns-[8rem] gap-x-6 sm:columns-[13rem] sm:gap-x-10";
