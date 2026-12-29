import {readdirSync, readFileSync} from 'node:fs'
import {parse,slugPattern} from '../server/posts.js'
export default class Posts {
  data(){return {permalink:'posts.json',eleventyExcludeFromCollections:true}}
  render(){
    return JSON.stringify(readdirSync('editor').filter(name=>name.endsWith('.md')&&slugPattern.test(name.slice(0,-3))).map(name=>{
      const {meta,body}=parse(readFileSync('editor/'+name,'utf8'))
      return {slug:name.slice(0,-3),title:meta.title,date:meta.date,discussion:meta.discussion,body}
    }).sort((a,b)=>String(b.date).localeCompare(String(a.date))))
  }
}
