/** Google's own photos can be shown and resized. Street View thumbnails, which some listings carry, answer with an error. */
export const usablePhoto = (url?: string) => url?.startsWith("https://lh3.googleusercontent.com/") ? url : undefined;

/**
 * The size sits at the end of the address. p crops around the subject, so a portrait still
 * fills the box; rj and l75 ask for a JPEG, because some originals come as megabyte PNGs.
 */
export const sizedPhoto = (url: string, width: number, height: number) => url.replace(/=[^=/]*$/, `=w${width}-h${height}-p-k-no-rj-l75`);
