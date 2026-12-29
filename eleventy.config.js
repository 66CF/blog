import { build } from 'esbuild'

export default function (config) {
  config.addPassthroughCopy('src/preview/css')
  config.addPassthroughCopy('src/assets')
  config.addWatchTarget('editor/')
  config.on('eleventy.before', () => build({
    entryPoints: ['editor/app.jsx','editor/reader.jsx'], outdir: process.argv.includes('--serve')?'_local':'_site', bundle: true,
    format: 'esm', splitting: true, minify: true,
    define: {'process.env.NODE_ENV': '"production"'}
  }))
  return { dir: {input:'src'} }
}
