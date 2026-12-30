import {readdirSync,readFileSync} from 'node:fs'
import MarkdownIt from 'markdown-it'

const md=new MarkdownIt({html:false})
export default function pages(){
  const dir='content/pages'
  const slugs=new Set()
  return readdirSync(dir).filter(name=>name.endsWith('.md'))
    .sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(name=>{
      const slug=name.replace(/^\d+-/,'').slice(0,-3)
      if(!/^[a-z0-9][a-z0-9-]*$/.test(slug)||slugs.has(slug)||['editor','preview','assets','fonts'].includes(slug))
        throw new Error('Invalid or duplicate page: '+name)
      slugs.add(slug)
      const source=readFileSync(dir+'/'+name,'utf8')
      const env={}
      const tokens=md.parse(source,env)
      const heading=tokens.findIndex(t=>t.type==='heading_open'&&t.tag==='h1'&&t.level===0)
      const title=heading<0?slug:tokens.splice(heading,3)[1].content
      const html=md.renderer.render(tokens,md.options,env)
      return {file:name.slice(0,-3),slug,title,url:slug==='home'?'/':'/'+slug+'/',html}
    })
}
