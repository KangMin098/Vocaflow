// apps/web/src/components/kids/__tests__/activity-trail.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { KidsActivityTrail } from '../KidsActivityTrail'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'

const activities = KIDS_COURSES[0].activities

it.each([0, 2, 4])('shows the actual saved position %s as pictures without offering a skip', index => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(<KidsActivityTrail activities={activities} index={index} />)
  expect(host.querySelector('[role=list]')?.getAttribute('aria-label')).toBe(`Activity ${index + 1} of 5`)
  expect(host.querySelectorAll('[role=listitem]')).toHaveLength(activities.length)
  expect(host.querySelectorAll('[aria-current=step]')).toHaveLength(1)
  expect(host.querySelector('[aria-current=step]')?.getAttribute('data-kind')).toBe(activities[index].kind)
  expect(host.querySelectorAll('[data-done=true]')).toHaveLength(index)
  expect(host.querySelectorAll('.kids-trail-done')).toHaveLength(index)
  expect(host.querySelectorAll('button,a,[tabindex]')).toHaveLength(0)
  expect(host.textContent).toBe('')
})

it('describes actions without exposing an independent question answer', () => {
  const html = renderToStaticMarkup(<KidsActivityTrail activities={activities} index={0} />)
  expect(html).toContain("Listen, now")
  expect(html).toContain("Read, coming up")
  expect(html).not.toContain('sun')
  expect(html).not.toContain('moon')
})
