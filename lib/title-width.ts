/**
 * Google cuts a title at a width, not at a number of letters: about 600px on a desktop
 * result. It publishes no figure, so this keeps a little below what results show today.
 */
export const TITLE_WIDTH = 580;

/** Rough width of a title in a desktop result, 20px Arial. Arabic letters are narrow, Chinese ones square. */
export function titleWidth(text: string): number {
  let width = 0;
  for (const letter of text) {
    width += /[\u2e80-\u9fff\uff00-\uffef]/.test(letter) ? 20
      : /[\u0300-\u036f\u064b-\u065f]/.test(letter) ? 0
      : /[؀-ۿ]/.test(letter) ? 9
      : /[iljI|'’.,:;! ()/tfr-]/.test(letter) ? 6
      : /[mwMW@%&]/.test(letter) ? 16
      : /\p{Lu}/u.test(letter) ? 13.5
      : 11;
  }
  return Math.round(width);
}

/** The first title that fits. The last one is the shortest and always acceptable. */
export function fitTitle(titles: readonly string[]): string {
  return titles.find(title => titleWidth(title) <= TITLE_WIDTH) ?? titles[titles.length - 1];
}

const SITE = ' | Thriftly';
/** Google prints the site's name above every result, so the title carries it only when there is room. */
export function brandedTitle(title: string): string {
  return title.includes('Thriftly') || titleWidth(title + SITE) > TITLE_WIDTH ? title : title + SITE;
}
