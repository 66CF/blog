import {readdirSync,readFileSync} from 'node:fs'
import {parse,slugPattern} from '../server/posts.js'
export default class Posts {
  data(){return {permalink:'posts.json',eleventyExcludeFromCollections:true}}
  render(){
    const posts=[]
    for(const name of readdirSync('editor')){
      const slug=name.slice(0,-3)
      if(!name.endsWith('.md')||!slugPattern.test(slug))continue
      const {meta,body,header}=parse(readFileSync('editor/'+name,'utf8'))
      posts.push({slug,title:meta.title,date:meta.date,discussion:meta.discussion,body,
        ...(process.env.ELEVENTY_RUN_MODE==='serve'?{header}:{})})
    }
    return JSON.stringify(posts.sort((a,b)=>String(b.date).localeCompare(String(a.date))))
  }
}
