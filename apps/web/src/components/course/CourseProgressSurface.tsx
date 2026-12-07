// apps/web/src/components/course/CourseProgressSurface.tsx
'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics/client'
import type { CourseProgressSnapshot } from '@/lib/course/progress'
import { CourseProgress } from './CourseProgress'

export function CourseProgressSurface({ snapshot, variant }: { snapshot: CourseProgressSnapshot; variant: 'map' | 'growth' }) {
  const enrolled = Boolean(snapshot.course)
  useEffect(() => {
    if (snapshot.available && snapshot.viewerId) track({ name: 'course_progress_viewed', props: { surface: variant, enrolled } })
  }, [snapshot.available, snapshot.viewerId, variant, enrolled])
  return <div className="my-8" data-testid="course-progress-surface" data-course-id={snapshot.course?.id ?? ''} data-completed-steps={snapshot.course?.completedSteps} data-total-steps={snapshot.course?.totalSteps} data-completed-units={snapshot.course?.completedUnits}>
    <CourseProgress snapshot={snapshot} variant={variant} onInteraction={action => track({ name: 'course_progress_action', props: { surface: variant, action } })} />
  </div>
}
