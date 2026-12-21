import { createContext, useContext } from 'react'
export type Lang = 'en' | 'ko'
export const Language = createContext<Lang>('en')
export function initialLanguage(): Lang {
  const forced = new URLSearchParams(location.search).get('lang')
  if (forced === 'en' || forced === 'ko') return forced
  try {
    const lang = localStorage.getItem('reconcile-language')
    if (lang === 'en' || lang === 'ko') return lang
  } catch {}
  return navigator.language.startsWith('ko') ? 'ko' : 'en'
}
export function useCopy() {
  const lang = useContext(Language)
  return (english: string, korean: string) => (lang === 'ko' ? korean : english)
}
export type Copy = ReturnType<typeof useCopy>
export function dateLabel(date: string, t: Copy) {
  return date
    ? new Date(date).toLocaleDateString(t('en-US', 'ko-KR'), {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : '—'
}
export function describeError(raw: string, t: Copy) {
  const messages = [
    ['Use a positive', '양수 금액을 입력하세요. 예) 1,250.50'],
    ['Too many decimal', '통화에 맞는 소수 자릿수를 확인하세요.'],
    ['Amount outside', '금액이 허용 범위를 벗어났어요.'],
    ['Use YYYY', '날짜를 YYYY-MM-DD 형식으로 바꾸거나 날짜 열을 제외하세요.'],
    ['Invalid date', '날짜가 올바르지 않아요.'],
    ['Currency differs', '선택한 통화와 다른 값이 있어요.'],
    ['Include a header', '열 제목과 거래를 한 건 이상 포함하세요.'],
    ['Use 2–80', '열은 2~80개, CSV·TSV는 10만 행, 나머지는 1천 행까지 지원해요.'],
    ['Extra columns', '열 개수가 맞지 않아요. 쉼표가 포함된 금액은 큰따옴표로 감싸세요.'],
    ['quotation marks', '따옴표가 짝이 맞는지 보세요.'],
    ['smaller than 5', '5MB 이하 파일을 선택하세요.'],
    ['25 MB', '25MB 이하 파일을 선택하세요.'],
    ['25 pages', 'PDF는 최대 25쪽까지 지원해요.'],
    ['select a name', '이름과 금액 열을 지정하세요.'],
    ['different column', '한 열을 두 번 사용할 수 없어요.'],
    ['name and reference', '이름은 필수이며 이름과 참조번호는 각각 180자 이내여야 해요.'],
    ['Total exceeds', '합계가 너무 커요. 파일을 나눠서 시도하세요.'],
    ['Processing stopped', '처리가 중단됐어요.'],
    ['PDF', '텍스트 PDF의 열과 형식을 확인하거나 CSV로 변환하세요.'],
    ['Choose a CSV', 'CSV, TSV, XLSX 또는 텍스트 PDF를 선택하세요.'],
  ]
  const record = raw.match(/record (\d+)/)?.[1]
  const msg =
    messages.find(([key]) => raw.includes(key))?.[1] ?? '파일 형식과 내용을 확인해 주세요.'
  return t(raw, (record ? record + '번째 거래 · ' : '') + msg)
}
