/** Reasons not to use a line about a store photo (scripts/describe-photos.ts). */
export function photoWordsProblems(text: string): string[] {
  return [
    ...(text.length < 20 || text.length > 140 || /[\n<>{}]/.test(text) ? ['Too short, too long or not one line.'] : []),
    ...(/^(an? |the )?(photo|image|picture|none|logo)\b/i.test(text) ? ['Begins with what it is, not what it shows.'] : []),
    // "Men's shoes" are goods. "Two men" are people.
    ...(/\b(man|men|woman|women|person|people|customers?|shoppers?|employees?|staff|boys?|girls?|child|children|kids?|bab(y|ies)|ladies|lady|guy|guys|selfie|crowd|group of|gathered)\b(?!['’]|s['’])/i.test(text) ? ['Mentions people.'] : []),
    ...(/\d{3}[^a-z]*\d{4}|https?:|www\.|\.(com|org|net)\b|@/i.test(text) ? ['Repeats a phone number or an address.'] : []),
    ...(/\b(i can't|i cannot|sorry|unable to|appears to be a blank)\b/i.test(text) ? ['Not a description.'] : []),
  ];
}
