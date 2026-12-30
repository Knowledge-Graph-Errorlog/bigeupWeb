// 공지와 방침 시행은 한국 시각 기준이다. AI 모델 전환은 서버에서 별도로 진행한다.
export const announced = '2026년 12월 29일'
export const effective = '2027년 1월 5일 오후 9시 (한국 시간)'
const starts = Date.parse('2027-01-05T21:00:00+09:00')
export const updatedPrivacy = () => Date.now() >= starts
