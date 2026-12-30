import {load,dump,JSON_SCHEMA} from 'js-yaml'
export const slugPattern=/^[a-z0-9\u4e00-\u9fff][a-z0-9\u4e00-\u9fff-]{0,63}$/
export function parse(markdown) {
  const head=markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n(?:\r?\n)?/)
  if(!head)throw new Error('Invalid front matter')
  const meta=load(head[1],{schema:JSON_SCHEMA})
  return {meta,body:markdown.slice(head[0].length).trimEnd(),header:head[0]}
}
export function serialize(meta,body){
  return '---\n'+dump(meta,{schema:JSON_SCHEMA,lineWidth:-1})+'---\n\n'+body.trimEnd()+'\n'
}
