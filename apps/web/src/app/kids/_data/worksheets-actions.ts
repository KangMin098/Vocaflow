// apps/web/src/app/kids/_data/worksheets-actions.ts
'use server'
import { loadPlayWorksheets } from './worksheets-server'

/** Readonly refresh; authentication and child ownership are checked by the loader. */
export async function reloadPlayWorksheets(childId: string) {
  return loadPlayWorksheets(childId)
}
