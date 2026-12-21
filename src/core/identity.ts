// Preserve explicit company forms separately from the fuzzy search key.
// This is a conservative string comparison, not an entity registry lookup.
export function form(raw: string) {
  const s = raw.normalize('NFKC').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim()
  const tokens =
    s.match(
      /\(주\)|주식회사|유한책임회사|유한회사|합자회사|합명회사|\(유\)|\b(?:incorporated|inc|ltd|limited|llc|llp|plc|corp|corporation|gmbh|co|company|pte)\b/gu,
    ) ?? []
  return tokens
    .map(
      (v) =>
        (
          ({
            incorporated: 'inc',
            corporation: 'corp',
            limited: 'ltd',
            company: 'co',
            '(주)': '주식회사',
            '(유)': '유한회사',
          }) as Record<string, string>
        )[v] ?? v,
    )
    .join('/')
}
export function incompatible(a: string, b: string) {
  return !!(a && b && a !== b)
}
export function identityKey(raw: string) {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/주식회사|\(주\)/gu, '(주)')
    .replace(/[\s.,]+/gu, '')
}
