// apps/web/tests/e2e/fixtures/play-action-aliases.ts
import path from 'node:path'

// Next replaces server actions with RPC references. esbuild must not bundle their server dependencies.
export const playActionAliases = Object.fromEntries(
  ['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [
    `@/app/kids/_data/${name}-actions`, path.join(__dirname, 'play-server-actions.ts'),
  ]),
)
