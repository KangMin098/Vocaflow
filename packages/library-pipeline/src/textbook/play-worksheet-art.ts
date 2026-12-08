// packages/library-pipeline/src/textbook/play-worksheet-art.ts
/** Original monochrome drawings. The caller supplies the SVG viewBox, fill="none"
 * and stroke="currentColor"; these fragments contain no text or external assets.
 * Recognition and print review are still required before an artifact is published.
 */
export interface PlayWorksheetArtEntry { label: string; drawing: string }

export const PLAY_WORKSHEET_ART = {
  // These three fragments are byte-identical to the first reviewed worksheet.
  sun: { label: '해', drawing: '<circle cx="50" cy="50" r="22"/><path d="M50 5v13M50 82v13M5 50h13M82 50h13M18 18l10 10M72 72l10 10M18 82l10-10M72 28l10-10"/>' },
  moon: { label: '달', drawing: '<path d="M66 9a42 42 0 1 0 0 82 35 35 0 0 1 0-82Z"/>' },
  star: { label: '별', drawing: '<path d="m50 5 13 28 31 4-23 22 6 32-27-15-27 15 6-32L6 37l31-4Z"/>' },
  rain: { label: '비', drawing: '<path d="M24 53a15 15 0 0 1-2-30 21 21 0 0 1 40-6 18 18 0 1 1 13 36H24ZM25 65l-6 12M48 65l-6 12M71 65l-6 12M36 81l-5 10M59 81l-5 10"/>' },
  book: { label: '책', drawing: '<path d="M50 27C38 16 22 15 9 20v61c14-5 29-3 41 8 12-11 27-13 41-8V20c-13-5-29-4-41 7ZM50 27v62M18 31c8-1 16 1 23 5M18 44c8-1 16 1 23 5M59 36c7-4 15-6 23-5M59 49c7-4 15-6 23-5"/>' },
  cup: { label: '컵', drawing: '<path d="M18 23h51v43a22 22 0 0 1-22 22h-7a22 22 0 0 1-22-22V23ZM69 32h9a15 15 0 0 1 0 30h-9M69 41h8a6 6 0 0 1 0 12h-8M12 93h66"/>' },
  hat: { label: '모자', drawing: '<path d="M23 64 30 22q20-12 40 0l7 42M25 52h50M23 64C4 67 4 80 23 84q27 7 54 0c19-4 19-17 0-20M23 64q27 7 54 0"/>' },
  egg: { label: '달걀', drawing: '<path d="M50 8C35 8 18 43 18 62a32 28 0 0 0 64 0C82 43 65 8 50 8Z"/>' },
  bear: { label: '곰', drawing: '<path d="M24 29a13 13 0 1 1 19-12M57 17a13 13 0 1 1 19 12M18 49c0-25 14-36 32-36s32 11 32 36v13c0 20-14 30-32 30S18 82 18 62V49Z"/><ellipse cx="50" cy="66" rx="20" ry="15"/><circle cx="36" cy="45" r="3"/><circle cx="64" cy="45" r="3"/><path d="m44 60 6 6 6-6ZM50 66v7m0 0q-6 6-11 0m11 0q6 6 11 0"/>' },
  bird: { label: '새', drawing: '<path d="M17 62 8 40l24 10c4-20 14-31 30-31a18 18 0 0 1 18 20l14 8-15 7c-6 23-23 32-43 24L17 62ZM34 53q11-12 28-6-5 18-22 18M44 80v12m15-13v13M38 92h12m3 0h12"/><circle cx="66" cy="33" r="3"/>' },
  cat: { label: '고양이', drawing: '<path d="m21 36-3-27 24 15h16L82 9l-3 27c9 11 10 29 2 41-12 18-50 18-62 0-8-12-7-30 2-41ZM25 56h13m24 0h13M28 46l9 3m26 0 9-3M44 64l6 6 6-6ZM50 70v7m0 0-8 5m8-5 8 5M30 69 6 64m24 12L6 80M70 69l24-5M70 76l24 4"/>' },
  cow: { label: '소', drawing: '<path d="M28 26Q8 18 8 35q5 12 20 4M72 26q20-8 20 9-5 12-20 4M30 22 24 8q14 0 17 14M59 22q3-14 17-14l-6 14M28 29q22-14 44 0v34q0 25-22 25T28 63V29Z"/><ellipse cx="50" cy="68" rx="27" ry="18"/><circle cx="39" cy="42" r="3"/><circle cx="61" cy="42" r="3"/><ellipse cx="39" cy="68" rx="3" ry="5"/><ellipse cx="61" cy="68" rx="3" ry="5"/><path d="M39 26q-6 14 3 18l10-10-2-13"/>' },
  dog: { label: '개', drawing: '<path d="M31 24C15 13 6 23 10 43l5 24q13 8 17-15M69 24c16-11 25-1 21 19l-5 24q-13 8-17-15M30 31q0-17 20-17t20 17v31q0 27-20 27T30 62V31Z"/><circle cx="40" cy="43" r="3"/><circle cx="60" cy="43" r="3"/><path d="M35 64q15-14 30 0M44 62l6 7 6-7ZM50 69v8m-9 0q9 8 18 0M45 82v7q5 8 10 0v-7"/>' },
  fish: { label: '물고기', drawing: '<path d="M74 50 94 28v44L74 50ZM74 50C60 18 25 20 7 50c18 30 53 32 67 0ZM47 29l10-17 11 23M47 71l10 17 11-23M32 31q-13 19 0 38M40 50l14-10v20Z"/><circle cx="21" cy="46" r="3"/>' },
  bag: { label: '가방', drawing: '<path d="M34 27V18a16 12 0 0 1 32 0v9M27 26h46l10 65H17l10-65ZM27 43h46M27 56h46v24H27V56ZM41 56v9h18v-9"/>' },
  bed: { label: '침대', drawing: '<path d="M10 27v65m80-45v45M10 69h80v15H10M10 47h65q15 0 15 15v7H10V47ZM17 46V34h24q8 0 8 12M16 84v8m68-8v8"/>' },
  box: { label: '상자', drawing: '<path d="m10 30 40-18 40 18v44L50 93 10 74V30ZM10 30l40 18 40-18M50 48v45M31 21l40 18v17l-9-4-9 12V46M22 64l15 7"/>' },
  door: { label: '문', drawing: '<path d="M16 93V8h68v85M24 93V16h52v77M31 25h38v29H31V25ZM31 66h38v18H31V66M8 93h84"/><circle cx="67" cy="60" r="3"/>' },
  hand: { label: '손', drawing: '<path d="M33 91V77L15 56q-5-8 2-12 5-3 10 3l7 7V22q0-9 8-9 7 0 7 9v24-33q0-9 8-9t8 9v33-27q0-8 7-8t7 8v30-19q0-8 7-8t7 8v35q0 12-13 26H33ZM43 69q13-8 25 0"/>' },
  foot: { label: '발', drawing: '<path d="M36 35q-18 6-16 26l8 24q3 11 16 11 15 0 16-14l-2-14q-2-10 10-19 10-9 5-17-5-7-15-3l-22 6Z"/><ellipse cx="70" cy="15" rx="10" ry="13"/><ellipse cx="49" cy="15" rx="7" ry="9"/><ellipse cx="34" cy="19" rx="6" ry="8"/><ellipse cx="22" cy="27" rx="5" ry="7"/><ellipse cx="14" cy="39" rx="4" ry="6"/>' },
  ear: { label: '귀', drawing: '<path d="M28 33C27 6 64 2 77 23c13 21-3 32-13 41-7 6-5 23-17 27-10 4-19-2-19-14M40 35c0-17 23-18 28-4 5 12-8 17-12 24-4 6-1 13-9 15M44 42q-14 3-5 16l7 6"/>' },
  eye: { label: '눈', drawing: '<path d="M6 53q44-54 88 0Q50 99 6 53ZM14 32l8 10M31 21l5 12M50 17v12M69 21l-5 12M86 32l-8 10"/><circle cx="50" cy="52" r="21"/><circle cx="50" cy="52" r="9"/>' },
  head: { label: '머리', drawing: '<path d="M29 65q-13 0-13-12 0-9 9-9V32C25 2 75 2 75 32v12q9 0 9 9 0 12-13 12-6 23-21 23S35 88 29 65ZM26 36q14-3 24-17 9 13 24 15M38 49h3m18 0h3M50 50l-4 13h8M40 73q10 7 20 0"/>' },
  mouth: { label: '입', drawing: '<path d="M8 49q19-7 32-21l10 6 10-6q13 14 32 21-16 27-42 27T8 49ZM8 49q21 5 42-1 21 6 42 1M22 52q28 29 56 0M27 54v8m13-11v18m20-18v18m13-15v8"/>' },
  bread: { label: '빵', drawing: '<path d="M24 27C9 21 5 40 17 47v40h66V47c12-7 8-26-7-20C65 8 35 8 24 27ZM28 38v38h44V38M19 87l9-11m55 11L72 76"/>' },
  rice: { label: '밥', drawing: '<path d="M10 51h80Q86 84 62 90H38Q14 84 10 51ZM19 50q-5-16 8-19-1-13 13-13 10-15 20 0 14-1 13 13 13 3 8 19M28 36l6 4m10-11 3 6m11-2 5-4m3 13 6 2m-28 1 5-3M34 90v5h32v-5"/>' },
  milk: { label: '우유', drawing: '<path d="M24 29 37 9h31l10 20v62H24V29ZM24 29h54M37 9v20m0-12h31M66 29v62M24 40h42M24 78h42M45 47c-4 7-10 13-10 19a10 10 0 0 0 20 0c0-6-6-12-10-19Z"/>' },
  water: { label: '물', drawing: '<path d="M23 24h54l-7 67H30l-7-67ZM26 48q10-5 24 0t24 0M50 6c-4 6-7 9-7 12a7 7 0 0 0 14 0c0-3-3-6-7-12ZM39 60v19M38 33h24"/>' },
  cake: { label: '케이크', drawing: '<path d="m12 52 60-28 16 31v34H12V52ZM12 52l76 3M12 68h76M12 80h76M22 49q3 12 11 3 5-7 10 1 5 10 11 0 5-8 11 1 5 9 10 1M62 29V17h8v9M66 15q-9-5 0-14 9 9 0 14Z"/>' },
  tree: { label: '나무', drawing: '<path d="M42 65H27c-18 0-23-24-9-32-3-15 13-25 24-19 9-14 31-7 32 9 18 1 23 25 8 34-1 10-14 14-24 8M42 57v35h16V57M50 67 34 48m16 10 16-18M30 94h40"/>' },
  mouse: { label: '생쥐', drawing: '<path d="M61 76c27 17 40-12 26-19M28 41C9 45 5 23 18 16q14-8 23 15M59 31q9-23 23-15 13 7-6 25M27 42q23-22 46 0l-6 24-17 18-17-18-6-24ZM44 71l6 6 6-6ZM29 61 7 57m24 11L8 73M71 61l22-4M69 68l23 5"/><circle cx="38" cy="49" r="3"/><circle cx="62" cy="49" r="3"/>' },
  horse: { label: '말', drawing: '<path d="m26 54-13-6 9-18 9-6 3-17 10 13 12-12 2 21q20 8 24 32v30H51V69q-12 4-25-15ZM56 29q-2 16 13 30v31M51 69 40 57M30 42h4M20 53l15 3M38 29l6-2"/><circle cx="39" cy="35" r="3"/>' },
  car: { label: '자동차', drawing: '<path d="m17 44 12-23h38l16 23 10 5v28H7V49l10-5ZM17 44h66M36 21l-8 23m24-23v23m13-23 12 23M8 59h13v10H8m71-10h13v10H79M35 58h29"/><circle cx="27" cy="78" r="12"/><circle cx="73" cy="78" r="12"/><circle cx="27" cy="78" r="4"/><circle cx="73" cy="78" r="4"/>' },
  shoe: { label: '신발', drawing: '<path d="M11 30h22q0 20 21 25l29 7q10 3 10 14v12H7V53l4-23ZM7 77h86M16 39v15h15M38 48l-8 12m20-6-7 12m19-9-6 12M15 88v5h70v-5"/>' },
  hair: { label: '머리카락', drawing: '<path d="M13 87V39C13 0 87 0 87 39v48H66V48q-11-3-16-17-5 14-16 17v39H13ZM22 83V40q0-17 13-23M31 83V55M78 83V40q0-17-13-23M69 83V55M41 15q-6 16-15 23M59 15q6 16 15 23"/>' },
  arm: { label: '팔', drawing: '<path d="M16 15q12-9 24 0v34l17 13 17-23V29q0-5 5-5t5 5v7-12q0-5 5-5t5 5v17q5 7 0 14L69 85q-7 9-16 2L20 62q-4-3-4-10V15ZM54 62l12 10M74 39l16 10M24 28v20q0 5 5 8"/>' },
  leg: { label: '다리', drawing: '<path d="M30 8q14-5 29 0l2 28q0 12-7 26v13l24 8q12 4 8 10H26V66l5-23-1-35ZM37 41q8 6 16 0M32 74v10M65 85l-2 8m11-5-2 5m9-3-2 3"/>' },
} as const satisfies Record<string, PlayWorksheetArtEntry>

export type PlayWorksheetArtWord = keyof typeof PLAY_WORKSHEET_ART

/** No substitute drawing: these meanings need color, context, comparison or a
 * relationship. A later activity must author that evidence before using them.
 */
export const PLAY_WORKSHEET_UNSUPPORTED_ART = {
  red: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  blue: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  yellow: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  green: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  orange: '현재 유닛에서는 과일이 아닌 색 뜻이므로 흑백으로 구별할 수 없음',
  pink: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  brown: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  black: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  white: '색 자체가 뜻이므로 흑백 선화로 구별할 수 없음',
  one: '수량 대응과 세기 활동이 필요함',
  two: '수량 대응과 세기 활동이 필요함',
  three: '수량 대응과 세기 활동이 필요함',
  four: '수량 대응과 세기 활동이 필요함',
  five: '수량 대응과 세기 활동이 필요함',
  six: '수량 대응과 세기 활동이 필요함',
  seven: '수량 대응과 세기 활동이 필요함',
  eight: '수량 대응과 세기 활동이 필요함',
  nine: '수량 대응과 세기 활동이 필요함',
  ten: '수량 대응과 세기 활동이 필요함',
  mom: '생김새만으로 가족 관계를 판정할 수 없음',
  dad: '생김새만으로 가족 관계를 판정할 수 없음',
  brother: '생김새만으로 형제 관계를 판정할 수 없음',
  sister: '생김새만으로 자매 관계를 판정할 수 없음',
  baby: '나이와 가족 맥락을 확인하는 별도 장면이 필요함',
  family: '인물 집합만으로 가족 관계를 확정할 수 없음',
  run: '움직임과 행동 맥락을 보여 주는 별도 장면이 필요함',
  sit: '자세와 행동 맥락을 보여 주는 별도 장면이 필요함',
  eat: '행동 맥락을 보여 주는 별도 장면이 필요함',
  sleep: '행동 맥락을 보여 주는 별도 장면이 필요함',
  up: '기준점과 방향의 관계가 필요함',
  down: '기준점과 방향의 관계가 필요함',
  big: '같은 종류의 대상을 비교하는 기준이 필요함',
  small: '같은 종류의 대상을 비교하는 기준이 필요함',
  hot: '온도 맥락이 필요하며 선화만으로 판정할 수 없음',
  cold: '온도 맥락이 필요하며 선화만으로 판정할 수 없음',
  happy: '표정만으로 감정을 확정하지 않는 별도 맥락이 필요함',
  sad: '표정만으로 감정을 확정하지 않는 별도 맥락이 필요함',
} as const

export type PlayWorksheetUnsupportedArtWord = keyof typeof PLAY_WORKSHEET_UNSUPPORTED_ART
