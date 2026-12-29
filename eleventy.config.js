import { build } from 'esbuild'
export default function (config) {
  config.addWatchTarget('editor/')
  config.on('eleventy.before', () => build({
    entryPoints: ['editor/app.jsx'], outdir: '_site', bundle: true,
    format: 'esm', splitting: true, minify: true, loader: {'.md':'text'},
    define: {'process.env.NODE_ENV': '"production"'}
  }))
  return { dir: {input:'src'} }
}
