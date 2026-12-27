// apps/web/src/components/kids/papercut/motion/crane/pickup.ts
import { EASE, type Tweens } from '../castle/tweens'

// 공용 무대가 한 번에 100ms로 제한한 시간 중 일부만 놀이에 되돌린다.
// 가장 짧은 내려놓기(230ms × .64)보다 작게 유지하고, 긴 정지 뒤에는 건너뛰지 않는다.
export function orderStep(dt: number, elapsedMs: number) {
  if (dt < .1 || !Number.isFinite(elapsedMs) || elapsedMs > 500) return dt
  return Math.max(dt, Math.min(.14, elapsedMs / 1000))
}

// 한 번의 선택을 한 시계로 재생한다. 경계를 지나친 시간도 다음 동작에 쓰고
// 층 교체나 그림 정리처럼 한 번만 해야 하는 일은 순서대로 실행한다.
export class Pickup {
  private steps: { seconds: number; draw: (k: number) => void }[] = []

  move(seconds: number, draw: (k: number) => void) {
    this.steps.push({ seconds, draw })
  }
  cue(run: () => void) {
    this.steps.push({ seconds: 0, draw: run })
  }

  async play(time: Tweens, story: boolean) {
    if (time.reduced) {
      for (const step of this.steps) step.draw(1)
      return
    }
    // 이야기와 영상 출력은 원래의 마디별 길이를 유지한다.
    if (story) {
      for (const step of this.steps) {
        if (step.seconds) await time.run(step.seconds, step.draw)
        else step.draw(1)
      }
      return
    }
    // 눌러 싣기는 약 0.72초, 세 번째 짐은 약 0.84초. 직접 끌면 마지막 내려놓기만 남는다.
    const total = this.steps.reduce((sum, step) => sum + step.seconds, 0)
    let index = 0, start = 0
    await time.run(total * .64, t => {
      while (index < this.steps.length) {
        const step = this.steps[index]
        const elapsed = total * t - start
        if (t < 1 && step.seconds && elapsed < step.seconds) {
          step.draw(EASE.inOut(Math.max(0, elapsed) / step.seconds))
          break
        }
        step.draw(1)
        start += step.seconds
        index++
      }
    }, EASE.linear)
  }
}

