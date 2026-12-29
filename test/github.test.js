import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'

test('OAuth, owner guard, version check and Markdown write',async t=>{
  Object.assign(process.env,{GH_CLIENT_ID:'client',GH_CLIENT_SECRET:'test',SESSION_KEY:randomBytes(32).toString('hex')})
  const {endpoint}=await import('../server/github.js')
  const origin='https://blog-eleventy-eight.vercel.app'
  const cookies={}
  async function call(action,body,query={}){
    const res={code:200,setHeader(){},appendHeader(_,header){
      const [k,v]=header.split(';')[0].split('=')
      cookies[k]=v
    },redirect(code,url){this.code=code;this.url=url},status(code){this.code=code;return this},json(data){this.data=data}}
    await endpoint(action)({method:body?'POST':'GET',body,query,cookies,headers:{origin,'content-type':'application/json'}},res)
    return res
  }
  let id=72987740, sent
  const md=readFileSync('editor/baichuan.md','utf8')
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url.endsWith('access_token'))return Response.json({access_token:'test'})
    if(url.endsWith('/user'))return Response.json({login:'66CF',id})
    if(opts.method==='PUT'){
      sent=JSON.parse(opts.body)
      return Response.json({content:{sha:'next'},commit:{html_url:'test'}})
    }
    return Response.json({sha:'current',content:Buffer.from(md).toString('base64')})
  })
  assert.equal((await call('commit',{})).code,401)
  assert.equal((await call('callback',null,{})).code,400)
  const state=new URL((await call('login')).url).searchParams.get('state')
  assert.equal((await call('callback',null,{code:'abc',state})).code,302)
  assert.equal((await call('session')).data.markdown,md)
  id=1
  assert.equal((await call('commit',{})).code,403)
  id=72987740
  assert.equal((await call('commit',{sha:'old',body:'正文'})).code,409)
  assert.equal(sent,undefined)
  assert.equal((await call('commit',{sha:'current',body:'正文'})).data.sha,'next')
  assert.equal(Buffer.from(sent.content,'base64').toString(),md.split('---\n\n')[0]+'---\n\n正文\n')
  await call('logout',{})
  assert.equal((await call('session')).code,401)
})
