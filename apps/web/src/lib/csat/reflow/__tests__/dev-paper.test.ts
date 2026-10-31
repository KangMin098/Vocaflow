// apps/web/src/lib/csat/reflow/__tests__/dev-paper.test.ts
import fs from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { localPaperPath, matchesExam } from '../dev-paper'

const EXAMS = [
  '2014A', '2014B', '2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026',
  'M1809', 'M2006', 'M2106', 'M2109', 'M2206', 'M2209', 'M2306', 'M2309', 'M2406', 'M2409', 'M2506', 'M2509',
  'M2606', 'M2609', 'M2706',
]

describe('로컬 문제지 파일 이름 대응', () => {
  it('정답표는 문제지로 잡지 않는다', () => {
    expect(matchesExam('2026', '2026영어영역_정답표.pdf')).toBe(false)
    expect(matchesExam('M2506', '202506_영어영역_정답표.pdf')).toBe(false)
  })
  it('수능 · A/B형 · 모의평가 이름을 가른다', () => {
    expect(matchesExam('2026', '2026_영어영역_문제지.pdf')).toBe(true)
    expect(matchesExam('2014A', '2014_영어A-홀수형_문제.pdf')).toBe(true)
    expect(matchesExam('2014A', '2014_영어B-홀수형_문제.pdf')).toBe(false)
    expect(matchesExam('M2506', '202506_영어영역_문제지.pdf')).toBe(true)
    expect(matchesExam('2025', '202506_영어영역_문제지.pdf')).toBe(false)
  })
  it('학평은 실제 시행연도·월·학년이 모두 같은 문제지만 고른다', () => {
    expect(matchesExam('H2503G1', '2025학년도 3월 고1 전국연합학력평가 문제지.pdf')).toBe(true)
    expect(matchesExam('H2503G1', '2025학년도 3월 고2 전국연합학력평가 문제지.pdf')).toBe(false)
    expect(matchesExam('H2503G1', '2025학년도 6월 고1 전국연합학력평가 문제지.pdf')).toBe(false)
    expect(matchesExam('H2503G1', '2024학년도 3월 고1 전국연합학력평가 문제지.pdf')).toBe(false)
    expect(matchesExam('H2503G1', '2025학년도 3월 고1 전국연합학력평가 정답 및 해설.pdf')).toBe(false)
    expect(matchesExam('H2503G3', '2025학년도 3월 고3 대학수학능력시험 모의평가 문제지.pdf')).toBe(false)
  })
})

describe('개발 모드에서만 켜진다', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })
  it('이전 PC 경로가 없어도 공용 로컬 문제지를 찾는다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', '')
    vi.spyOn(fs, 'readdirSync').mockImplementation(((dir: fs.PathLike) => {
      if (String(dir) === 'D:/refs/csat-papers') return ['2026_영어영역_문제지.pdf']
      throw new Error('directory missing')
    }) as typeof fs.readdirSync)
    expect(localPaperPath('2026')?.replaceAll('\\', '/')).toBe('D:/refs/csat-papers/2026_영어영역_문제지.pdf')
  })
  it('프로덕션에서는 로컬 경로를 내주지 않는다', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(localPaperPath('2026')).toBeNull()
  })
  it('복원된 OneDrive Documents에서 수능과 모평 문제지를 찾는다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', '')
    vi.stubEnv('OneDrive', 'D:/restored-personal-drive')
    const root = path.join('D:/restored-personal-drive', 'Documents/영어')
    vi.spyOn(fs, 'readdirSync').mockImplementation(((dir: fs.PathLike) => {
      if (String(dir) === path.join(root, '수능영어기출/수능기출')) return ['2025_영어영역_문제지.pdf']
      if (String(dir) === path.join(root, '모의평가')) return ['202706_영어영역_문제지.pdf']
      throw new Error('directory missing')
    }) as typeof fs.readdirSync)
    expect(localPaperPath('2025')).toBe(path.join(root, '수능영어기출/수능기출/2025_영어영역_문제지.pdf'))
    expect(localPaperPath('M2706')).toBe(path.join(root, '모의평가/202706_영어영역_문제지.pdf'))
  })
  it('OneDrive 환경변수가 없어도 사용자 폴더의 복원 위치를 찾는다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', '')
    vi.stubEnv('OneDrive', '')
    vi.stubEnv('OneDriveConsumer', '')
    vi.stubEnv('OneDriveCommercial', '')
    const root = path.join(homedir(), 'OneDrive/Documents/영어/모의평가')
    vi.spyOn(fs, 'readdirSync').mockImplementation(((dir: fs.PathLike) => {
      if (String(dir) === root) return ['202706_영어영역_문제지.pdf']
      throw new Error('directory missing')
    }) as typeof fs.readdirSync)
    expect(localPaperPath('M2706')).toBe(path.join(root, '202706_영어영역_문제지.pdf'))
  })
  it('명시적으로 설정한 문제지 폴더를 기본 위치보다 우선한다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', 'D:/custom-papers')
    vi.spyOn(fs, 'readdirSync').mockReturnValue(['2025_영어영역_문제지.pdf'] as never)
    expect(localPaperPath('2025')).toBe(path.join('D:/custom-papers', '2025_영어영역_문제지.pdf'))
    expect(fs.readdirSync).toHaveBeenCalledTimes(1)
  })
  it('학평 회차도 복원된 문제지 검색 경로를 사용한다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', 'D:/restored-papers')
    vi.spyOn(fs, 'readdirSync').mockReturnValue(['2025학년도 3월 고1 전국연합학력평가 문제지.pdf'] as never)
    expect(localPaperPath('H2503G1')).toBe(path.join('D:/restored-papers', '2025학년도 3월 고1 전국연합학력평가 문제지.pdf'))
  })
  it('이상한 회차 id 는 파일 이름으로 흘려보내지 않는다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(localPaperPath('../../etc')).toBeNull()
  })
  it.runIf(
    fs.existsSync('C:/Users/Administrator/Documents/영어/모의평가') ||
    fs.existsSync(path.join(homedir(), 'OneDrive/Documents/영어/모의평가')),
  )('이 PC 에서 29회차가 모두 잡힌다', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CSAT_LOCAL_PAPERS', '')
    vi.stubEnv('CSAT_LOCAL_PAPER_DIRS', '')
    const missing = EXAMS.filter((e) => !localPaperPath(e))
    expect(missing).toEqual([])
  })
})
