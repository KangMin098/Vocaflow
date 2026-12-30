// apps/web/src/components/kids/papercut/motion/world/speed/FiveFriends.tsx
// 재기 화면의 한 장면: 새 배경 세 겹 위에 새 주인공 한 사람과 친구 다섯이 걷고 뛰고 인사한다(앱에서 가장 무거운 짜임). 아이 화면이 아니다.
'use client'
import { useCallback } from 'react'
import { BODY_RIG, makeBodyKit } from '../../body/parts'
import { artSheet, BODY_SHEET } from '../../grow/cast'
import { leadNow } from '../../grow/growth'
import { rest } from '../../grow/stances'
import { PixiStage, type SceneContext, type SceneHandle } from '../../PixiStage'
import { pipRig } from '../../rig/pip-rig'
import { BUDDY_ORDER, moveUrls, sheetArt, sheetBuddy } from '../../rig/sheet-buddy'
import { homePlace, placeUrls } from '../anime'
import { buildPlace } from '../place'

const TALL = 201, HERO = 410, FLOOR = 1070, LOOP_S = 9
export function FiveFriends({ onReady }: { onReady: () => void }) {
  const build = useCallback(async (ctx: SceneContext): Promise<SceneHandle> => {
    const { PIXI } = ctx, who = leadNow(), name = homePlace(1), arts = BUDDY_ORDER.slice(0, 5).flatMap(n => sheetArt(n, 'a') ?? []), urls = [BODY_SHEET, artSheet(who) ?? BODY_SHEET, ...arts.map(a => a.sheet), ...moveUrls(arts)]
    const place = await buildPlace(ctx, name, true); await PIXI.Assets.load(urls)
    const hero = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)).sprite, HERO, who); hero.view.position.set(362, 1020); hero.view.scale.set(HERO / BODY_RIG.height); place.on.addChild(hero.view)
    const pals = arts.map((a, i) => { const R = sheetBuddy(PIXI, a, PIXI.Assets.get(a.sheet), TALL), shade = new PIXI.Graphics().ellipse(0, 0, 70, 12).fill({ color: 0x442616, alpha: 0.22 }); place.on.addChild(shade, R.view); return { R, shade, i } })
    return {
      urls: [...urls, ...placeUrls(name)], ambient: ['walk'], resize: (w, h) => place.resize(w, h), destroy: () => place.destroy(),
      tick(dt, now) {
        const t = now % LOOP_S; place.tick(now); rest(hero, now)
        for (const { R, shade, i } of pals) { const s = Math.max(0, t - i * 0.17), u = Math.min(1, Math.max(0, (s - 5.2) / 0.8)), x = 636 + i * 264 + Math.max(0, 844 - s * 200), y = FLOOR - 340 * u * (1 - u); R.view.position.set(x, y); shade.position.set(x, FLOOR); R.toward(-1); if (s > 6.4 && s < 8) R.act('hello', (s - 6.4) / 1.6); else R.act('rest', 0); R.tick(dt) }
      },
    }
  }, [])
  return <PixiStage name="friends-five" reduced={false} style={{ position: 'absolute', inset: 0 }} build={build} onReady={onReady} />
}
