// output/claude-team/dcp-practice-read/capture/markup.config.mjs — T-0475 capture harness (no repo config change)
const W = 'D:/workspace/vocaflow-dcp-practice-read/apps/web'
const N = W + '/node_modules'
export default {
  resolve: {
    alias: [
      { find: '@', replacement: W + '/src' },
      { find: /^react-dom\/server$/, replacement: N + '/react-dom/server.node.js' },
      { find: /^react\/jsx-dev-runtime$/, replacement: N + '/react/jsx-dev-runtime.js' },
      { find: /^react\/jsx-runtime$/, replacement: N + '/react/jsx-runtime.js' },
      { find: /^react$/, replacement: N + '/react/index.js' },
    ],
  },
  esbuild: { jsx: 'automatic' },
  test: { root: 'D:/workspace/vocaflow-dcp-practice-read/output/claude-team/dcp-practice-read/capture', environment: 'node', include: ['markup.test.tsx'] },
}
