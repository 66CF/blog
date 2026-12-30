import { build } from 'esbuild'

export default function (config) {
  config.addPassthroughCopy('src/preview/css')
  config.addPassthroughCopy('src/assets')
  config.addPassthroughCopy('src/favicon.ico')
  config.addPassthroughCopy({
    'node_modules/@chinese-fonts/hwmct/dist/汇文明朝体/*.{css,woff2}':'fonts/huiwen-mincho',
    'node_modules/@chinese-fonts/hwmct/LICENSE':'fonts/huiwen-mincho/LICENSE'
  })
  config.addWatchTarget('editor/')
  config.addWatchTarget('content/pages/')
  if(process.argv.includes('--serve'))config.addPassthroughCopy({'content/pages':'page-source'})
  config.on('eleventy.before', () => build({
    entryPoints: ['editor/app.jsx','editor/reader.jsx'], outdir: process.argv.includes('--serve')?'_local':'_site', bundle: true,
    format: 'esm', splitting: true, minify: true,
    define: {'process.env.NODE_ENV': '"production"'}
  }))
  return { dir: {input:'src'} }
}
