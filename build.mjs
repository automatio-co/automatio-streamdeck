import { writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const plugin = 'ai.automatio.agent.sdPlugin'
const shared = { bundle: true, platform: 'node', format: 'esm', target: 'node20' }

await build({
	...shared,
	entryPoints: ['src/plugin.ts'],
	outfile: `${plugin}/bin/plugin.js`,
	banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
})
writeFileSync(`${plugin}/bin/package.json`, '{ "type": "module" }\n')

// The tests import these two.
await build({ ...shared, entryPoints: ['src/picture.ts', 'src/text.ts'], outdir: 'build' })
const { idlePicture } = await import('./build/picture.js')
writeFileSync(`${plugin}/imgs/plugin/key.svg`, `${idlePicture('')}\n`)
