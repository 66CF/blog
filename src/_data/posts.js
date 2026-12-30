import {readdirSync,readFileSync} from 'node:fs'
import {parse,slugPattern} from '../../server/posts.js'
export default function postsData(){
  const posts=[]
  const redirects=Object.entries(JSON.parse(readFileSync('editor/redirects.json','utf8')))
  for(const name of readdirSync('editor')){
    const slug=name.slice(0,-3)
    if(!name.endsWith('.md')||!slugPattern.test(slug))continue
    const {meta,body,header}=parse(readFileSync('editor/'+name,'utf8'))
    const aliases=redirects.filter(([,id])=>id===meta.discussion).map(([alias])=>alias)
    posts.push({slug,aliases,title:meta.title,date:meta.date,discussion:meta.discussion,body,
      ...(process.env.ELEVENTY_RUN_MODE==='serve'?{header}:{})})
  }
  return posts.sort((a,b)=>String(b.date).localeCompare(String(a.date)))
}
