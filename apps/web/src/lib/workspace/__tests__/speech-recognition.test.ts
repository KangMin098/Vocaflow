// apps/web/src/lib/workspace/__tests__/speech-recognition.test.ts
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { canInstallOnDeviceRecognition, createRecognizer, installOnDeviceRecognition, isSpeechRecognitionSupported, onDeviceRecognitionAvailability } from '../speech-recognition'

/** 기기 안 인식을 아는 최신 인식기 흉내(Chrome 139+ 꼴) */
class LocalRecognition {
  static made: LocalRecognition[] = []
  static status: unknown = 'available'
  static asked: unknown[] = []
  static available(options: unknown): Promise<unknown> {
    LocalRecognition.asked.push(options)
    return LocalRecognition.status instanceof Error ? Promise.reject(LocalRecognition.status) : Promise.resolve(LocalRecognition.status)
  }
  static installResult: unknown = true
  static installs: unknown[] = []
  static install(options: unknown): Promise<unknown> {
    LocalRecognition.installs.push(options)
    return LocalRecognition.installResult instanceof Error ? Promise.reject(LocalRecognition.installResult) : Promise.resolve(LocalRecognition.installResult)
  }
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 3
  // 실제 브라우저처럼 processLocally 는 프로토타입의 속성(IDL attribute)이다
  private local = false
  get processLocally() { return this.local }
  set processLocally(on: boolean) { this.local = on }
  started = 0
  onresult = null; onerror = null; onend = null; onstart = null
  constructor() { LocalRecognition.made.push(this) }
  start() { this.started += 1 }
  stop() {}
  abort() {}
}

/** 기기 안 처리를 모르는 예전 인식기 흉내(서버 인식만) */
class ServerRecognition {
  static made: ServerRecognition[] = []
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 3
  started = 0
  onresult = null; onerror = null; onend = null; onstart = null
  constructor() { ServerRecognition.made.push(this) }
  start() { this.started += 1 }
  stop() {}
  abort() {}
}

type SpeechWindow = { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
const install = (ctor: unknown) => { (window as unknown as SpeechWindow).webkitSpeechRecognition = ctor }

afterEach(() => {
  delete (window as unknown as SpeechWindow).webkitSpeechRecognition
  delete (window as unknown as SpeechWindow).SpeechRecognition
  LocalRecognition.made = []; LocalRecognition.asked = []; LocalRecognition.status = 'available'
  LocalRecognition.installs = []; LocalRecognition.installResult = true
  ServerRecognition.made = []
})

describe('createRecognizer — 기본 동작(따라읽기)은 그대로', () => {
  it('옵션 없이 만들면 processLocally 를 건드리지 않고 예전처럼 시작한다', () => {
    install(LocalRecognition)
    expect(createRecognizer().start({})).toBe(true)
    const rec = LocalRecognition.made[0]
    expect(rec.lang).toBe('en-US')
    expect(rec.continuous).toBe(false)
    expect(rec.interimResults).toBe(true)
    expect(rec.processLocally).toBe(false)
    expect(rec.started).toBe(1)
  })

  it('기기 안 처리를 모르는 인식기도 옵션 없이는 그대로 쓴다', () => {
    install(ServerRecognition)
    expect(isSpeechRecognitionSupported()).toBe(true)
    expect(createRecognizer('en-US').start({})).toBe(true)
    expect(ServerRecognition.made).toHaveLength(1)
  })

  it('인식 API 가 없으면 시작하지 않는다', () => {
    expect(isSpeechRecognitionSupported()).toBe(false)
    expect(createRecognizer().start({})).toBe(false)
  })
})

describe('createRecognizer — processLocally 옵션', () => {
  it('지원하는 인식기는 processLocally = true 로 만들어 시작한다', () => {
    install(LocalRecognition)
    expect(createRecognizer('en-US', { processLocally: true }).start({})).toBe(true)
    expect(LocalRecognition.made[0].processLocally).toBe(true)
    expect(LocalRecognition.made[0].started).toBe(1)
  })

  it('기기 안 처리를 모르는 인식기면 서버 인식으로 새지 않게 인식기를 만들지 않는다', () => {
    install(ServerRecognition)
    expect(createRecognizer('en-US', { processLocally: true }).start({})).toBe(false)
    expect(ServerRecognition.made).toHaveLength(0)
  })
})

describe('onDeviceRecognitionAvailability', () => {
  it('언어와 processLocally 를 함께 물어 브라우저 답을 돌려준다', async () => {
    install(LocalRecognition)
    await expect(onDeviceRecognitionAvailability('en-US')).resolves.toBe('available')
    expect(LocalRecognition.asked).toEqual([{ langs: ['en-US'], processLocally: true }])
    LocalRecognition.status = 'downloadable'
    await expect(onDeviceRecognitionAvailability('en-US')).resolves.toBe('downloadable')
    // 확인만 하고 인식기(마이크)는 만들지 않는다
    expect(LocalRecognition.made).toHaveLength(0)
  })

  it('판정할 수 없으면 모두 unavailable — API 없음·available() 없음·실패·알 수 없는 값', async () => {
    await expect(onDeviceRecognitionAvailability()).resolves.toBe('unavailable')
    install(ServerRecognition)
    await expect(onDeviceRecognitionAvailability()).resolves.toBe('unavailable')
    install(LocalRecognition)
    LocalRecognition.status = new Error('boom')
    await expect(onDeviceRecognitionAvailability()).resolves.toBe('unavailable')
    LocalRecognition.status = 'maybe'
    await expect(onDeviceRecognitionAvailability()).resolves.toBe('unavailable')
  })
})

describe('installOnDeviceRecognition', () => {
  it('언어와 processLocally 를 넘겨 install 을 곧바로(첫 await 전에) 부르고, 정확히 true 일 때만 true', async () => {
    install(LocalRecognition)
    expect(canInstallOnDeviceRecognition()).toBe(true)
    const pending = installOnDeviceRecognition('en-US')
    // 사용자 동작(클릭) 안에서 불린 그대로 install 이 시작돼야 내려받기가 허용된다
    expect(LocalRecognition.installs).toEqual([{ langs: ['en-US'], processLocally: true }])
    await expect(pending).resolves.toBe(true)
    // 인식기(마이크)는 만들지 않는다
    expect(LocalRecognition.made).toHaveLength(0)
  })

  it('false·거절·알 수 없는 값은 모두 false', async () => {
    install(LocalRecognition)
    LocalRecognition.installResult = false
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
    LocalRecognition.installResult = new DOMException('no gesture', 'NotAllowedError')
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
    LocalRecognition.installResult = 'yes'
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
  })

  it('install 이나 processLocally 가 없으면 받을 수 없다 — 아무것도 부르지 않는다', async () => {
    expect(canInstallOnDeviceRecognition()).toBe(false)
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
    install(ServerRecognition)
    expect(canInstallOnDeviceRecognition()).toBe(false)
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
    // install 은 있어도 processLocally 를 모르는 인식기
    class NoLocal { static install = LocalRecognition.install; start() {} stop() {} abort() {} }
    install(NoLocal)
    expect(canInstallOnDeviceRecognition()).toBe(false)
    await expect(installOnDeviceRecognition()).resolves.toBe(false)
    expect(LocalRecognition.installs).toHaveLength(0)
  })
})
