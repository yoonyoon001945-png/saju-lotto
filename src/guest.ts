import { ELEMENTS, type Element } from './saju';

/**
 * "사주 없이" 쓰기: 프로필(생년월일) 없이 통계(또는 완전 무작위)만으로 번호를 뽑는 모드.
 * 설정·기록·내 번호는 이 이름의 보관함에 따로 저장한다. 사주 모드가 기본이고 이건 보조 길이다.
 */
export const GUEST = { id: 'guest', name: '사주 없이' } as const;

/** 사주 정보가 없을 때: 모든 오행이 0 → 사주 가중치가 모든 번호에 똑같다 */
export const NO_SAJU = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
