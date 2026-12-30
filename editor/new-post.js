import {pinyin} from 'pinyin-pro'
import {stripEmptyFrontmatter} from './post-body.js'

// Only new drafts contain the title. Published posts keep it in the YAML header.
export function newPostFields(markdown){
  const [first,...lines]=stripEmptyFrontmatter(markdown).trimStart().split(/\r?\n/)
  const title=first.replace(/^\\?#{1,6}\s*/,'').trim()
  const words=pinyin(title.normalize('NFKC'),{toneType:'none',nonZh:'consecutive',v:true})
    .toLowerCase().replace(/[^a-z0-9]+/g,'-')
  const slug=words.replace(/^-/,'').slice(0,64).replace(/-$/,'')
  const body=lines.join('\n').replace(/^\s*\n/,'')
  return {title,slug,body}
}
