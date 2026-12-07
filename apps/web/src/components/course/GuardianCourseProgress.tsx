// apps/web/src/components/course/GuardianCourseProgress.tsx
import type { CourseProgressSnapshot } from '@/lib/course/progress'

export function GuardianCourseProgress({ snapshot }: { snapshot: CourseProgressSnapshot }) {
  if (!snapshot.available) return <p role="status" className="mt-4 break-keep text-sm">과정 진행을 확인하지 못했어요. 다시 열어 주세요.</p>
  const course = snapshot.course
  if (!course) return <p className="mt-4 break-keep text-sm">등록한 과정이 없어요. 자유 학습 기록은 위에서 볼 수 있어요.</p>
  return <section aria-label="자녀 과정 진행" data-testid="guardian-course-progress" data-course-id={course.id} data-completed-steps={course.completedSteps} data-total-steps={course.totalSteps} data-completed-units={course.completedUnits} className="mt-5 border-t border-[var(--bd)] pt-4">
    <h3 className="break-keep font-semibold">{course.title}</h3>
    <p className="mt-2 break-keep text-sm">마친 걸음 {course.completedSteps}/{course.totalSteps} · 마친 유닛 {course.completedUnits}/{course.totalUnits} · 건너뜀 {course.skippedSteps}</p>
    <p className="mt-2 break-keep text-sm">{course.next ? `다음: ${course.units.find(unit => unit.id === course.next?.unitId)?.goal}` : '과정의 모든 걸음을 지나왔어요.'}</p>
    <p className="mt-2 break-keep text-xs text-[var(--t2)]">과정 진행은 숙달 판정과 달라요. 점검 응답과 원인 근거는 학습자 Growth에서 확인해요.</p>
  </section>
}
