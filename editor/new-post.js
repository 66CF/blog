import {stripEmptyFrontmatter} from './post-body.js'

// Only new drafts contain the title. Published posts keep it in the YAML header.
export function newPostFields(markdown,slug){
  const [first,...lines]=stripEmptyFrontmatter(markdown).trimStart().split(/\r?\n/)
  const title=first.replace(/^\\?#{1,6}\s*/,'').trim()
  const body=lines.join('\n').replace(/^\s*\n/,'')
  return {title,slug,body}
}
