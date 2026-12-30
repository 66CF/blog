import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {newPostFields} from '../editor/new-post.js'
import {stripEmptyFrontmatter} from '../editor/post-body.js'
import {parse,slugPattern} from '../server/posts.js'

const placeholder='---\n"": ""\n---\n\n'

test('remove only the empty MDXEditor header at the start of a draft',()=>{
  assert.equal(stripEmptyFrontmatter(placeholder+'正文'),'正文')
  assert.equal(stripEmptyFrontmatter(placeholder.trim().replaceAll('\n','\r\n')),'')
  for(const body of ['---\n\n正文','---\ntitle: 示例\n---\n正文','正文\n\n'+placeholder,'```yaml\n'+placeholder+'```']){
    assert.equal(stripEmptyFrontmatter(body),body)
  }
})

test('new drafts take the first line as title and keep the manual address',()=>{
  const expected={title:'上海 GitHub，2026！',slug:'manual-address',body:'正文\n\n## 第二节'}
  for(const prefix of ['','# ','## ','\\# ',placeholder+'# ']){
    assert.deepEqual(newPostFields(prefix+expected.title+'\r\n\r\n正文\r\n\r\n## 第二节',expected.slug),expected)
  }
  assert.equal(newPostFields('# C#\n    code').title,'C#')
  assert.equal(newPostFields('# C#\n    code').body,'    code')
  assert.equal(newPostFields('# 只有标题').body,'')
  assert.equal(slugPattern.test(expected.slug),true)
  assert.equal(slugPattern.test('../上海'),false)
})

test('OAuth, owner guard, version check and Markdown write',async t=>{
  Object.assign(process.env,{GH_CLIENT_ID:'client',GH_CLIENT_SECRET:'test',SESSION_KEY:randomBytes(32).toString('hex')})
  const {endpoint}=await import('../server/github.js')
  const origin='https://www.qty.lat'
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
  let aliases={former:2}, currentSlug='baichuan', articleText, pending, conflict=false
  const md=readFileSync('editor/baichuan.md','utf8')
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url.endsWith('access_token'))return Response.json({access_token:'test'})
    if(url.endsWith('/user'))return Response.json({login:'66CF',id})
    if(url.includes('/contents/editor/redirects.json?ref='))
      return Response.json({content:Buffer.from(JSON.stringify(aliases)).toString('base64')})
    if(url.endsWith('/commits/main'))return Response.json({sha:'head',commit:{tree:{sha:'base'}}})
    if(url.endsWith('.md?ref=head')){
      if(url.endsWith('/'+currentSlug+'.md?ref=head')||url.endsWith('/memory.md?ref=head'))
        return Response.json({sha:'current'})
      return new Response(null,{status:404})
    }
    if(url.endsWith('/git/blobs')){
      articleText=JSON.parse(opts.body).content
      return Response.json({sha:'new-blob'})
    }
    if(url.endsWith('/git/trees')){
      const {base_tree,tree}=JSON.parse(opts.body)
      assert.equal(base_tree,'base')
      assert.equal(tree[0].path,'editor/'+currentSlug+'.md')
      assert.equal(tree[0].sha,null)
      assert.equal(tree[1].sha,'new-blob')
      assert.equal(tree[2].path,'editor/redirects.json')
      pending={slug:tree[1].path.slice(7,-3),aliases:JSON.parse(tree[2].content)}
      return Response.json({sha:'new-tree'})
    }
    if(url.endsWith('/git/commits')){
      const commit=JSON.parse(opts.body)
      assert.deepEqual(commit.parents,['head'])
      assert.equal(commit.tree,'new-tree')
      return Response.json({sha:'new-commit',html_url:'test'})
    }
    if(url.endsWith('/git/refs/heads/main')){
      assert.equal(opts.method,'PATCH')
      assert.deepEqual(JSON.parse(opts.body),{sha:'new-commit',force:false})
      if(conflict)return new Response(null,{status:422})
      currentSlug=pending.slug
      aliases=pending.aliases
      return Response.json({})
    }
    if(url.endsWith('/contents/content/pages/02-blog.md?ref=main'))
      return Response.json({sha:'page-version',content:Buffer.from('# blog\n').toString('base64')})
    if(url.endsWith('/editor/manual-address.md?ref=main'))return new Response(null,{status:404})
    if(url.endsWith('/former.md?ref=main'))return new Response(null,{status:404})
    if(url.endsWith('/new-post.md?ref=main'))return new Response(null,{status:404})
    if(url.endsWith('/graphql')){
      const {query,variables}=JSON.parse(opts.body)
      assert.equal(opts.headers.Authorization,'Bearer test')
      if(query.includes('discussionCategories')){
        return Response.json({data:{repository:{discussionCategories:{nodes:[{id:'category',slug:'general'}]}}}})
      }
      if(query.includes('createDiscussion')){
        return Response.json({data:{createDiscussion:{discussion:{number:5}}}})
      }
      if(query.includes('addDiscussionComment')){
        assert.equal(variables.input.body,'留言')
        return Response.json({data:{addDiscussionComment:{comment:{id:'example'}}}})
      }
      return Response.json({data:{repository:{discussion:{id:'thread'}},node:{discussion:{id:'other'}}}})
    }
    if(opts.method==='PUT'){
      sent=JSON.parse(opts.body)
      if(sent.sha==='page-version')assert.equal(url,'https://api.github.com/repos/66CF/blog/contents/content/pages/02-blog.md')
      return Response.json({content:{sha:'next'},commit:{html_url:'test'}})
    }
    return Response.json({sha:'current',content:Buffer.from(md).toString('base64')})
  })
  assert.equal((await call('commit',{})).code,401)
  assert.equal((await call('callback',null,{})).code,400)
  const params=new URL((await call('login')).url).searchParams
  assert.equal(params.get('redirect_uri'),origin+'/api/callback')
  const state=params.get('state')
  assert.equal((await call('callback',null,{code:'abc',state})).code,302)
  assert.equal((await call('session',null,{edit:'1'})).data.markdown,md)
  id=1
  assert.equal((await call('session')).data.owner,false)
  assert.equal((await call('session',null,{edit:'1'})).code,403)
  assert.equal((await call('comments',{action:'comment',body:'留言'})).code,200)
  assert.equal((await call('comments',{action:'comment',id:'other',body:'留言'})).code,400)
  assert.equal((await call('comments',{action:'delete',id:'other'})).code,403)
  assert.equal((await call('commit',{action:'create'})).code,403)
  assert.equal((await call('commit',{action:'delete'})).code,403)
  assert.equal((await call('commit',{slug:'../secret'})).code,400)
  assert.equal((await call('commit',{})).code,403)
  const rename={action:'update',slug:'baichuan',nextSlug:'poem',sha:'current',body:'正文'}
  assert.equal((await call('commit',rename)).code,403)
  const page={page:'02-blog',action:'update',sha:'page-version',body:'# blog\n\nintro'}
  assert.equal((await call('session',null,{edit:'1',page:page.page})).code,403)
  assert.equal((await call('commit',page)).code,403)
  id=72987740
  assert.equal((await call('commit',{sha:'old',body:'正文'})).code,409)
  assert.equal((await call('commit',{...rename,nextSlug:'../invalid'})).code,400)
  assert.equal((await call('commit',{...rename,sha:'old'})).code,409)
  assert.equal((await call('commit',{action:'create',slug:'former',body:'正文',title:'重名'})).code,409)
  assert.equal(sent,undefined)
  assert.equal((await call('commit',{sha:'current',body:'正文'})).data.sha,'next')
  assert.equal(Buffer.from(sent.content,'base64').toString(),md.split('---\n\n')[0]+'---\n\n正文\n')
  assert.equal(sent.author.email,'72987740+66CF@users.noreply.github.com')
  const draft=newPostFields('# 上海 GitHub\n\n第一段','manual-address')
  assert.equal((await call('commit',{action:'create',...draft,slug:undefined})).code,400)
  const published=await call('commit',{action:'create',...draft})
  assert.equal(published.code,200)
  const article=parse(published.data.markdown)
  assert.equal(article.meta.title,'上海 GitHub')
  assert.equal(article.body,'第一段')
  assert.equal((await call('commit',{action:'create',...newPostFields('# 另一个标题\n正文','baichuan')})).code,409)
  const create={action:'create',slug:'new-post',title:'文章'}
  assert.equal((await call('commit',{...create,body:placeholder})).code,400)
  assert.equal((await call('commit',{...create,body:placeholder+'新正文'})).code,200)
  const created=parse(Buffer.from(sent.content,'base64').toString())
  assert.equal(created.body,'新正文')
  assert.equal(created.meta.title,'文章')
  assert.equal(created.meta.discussion,5)
  assert.equal((await call('commit',{action:'update',sha:'current',body:placeholder+'更新正文'})).code,200)
  assert.equal(Buffer.from(sent.content,'base64').toString(),parse(md).header+'更新正文\n')
  assert.equal((await call('session',null,{edit:'1',page:page.page})).data.markdown,'# blog\n')
  assert.equal((await call('commit',{...page,page:'../editor/baichuan'})).code,400)
  for(const action of ['delete','create'])assert.equal((await call('commit',{...page,action})).code,400)
  assert.equal((await call('commit',{...page,sha:'old'})).code,409)
  assert.equal((await call('commit',page)).code,200)
  assert.equal(Buffer.from(sent.content,'base64').toString(),page.body+'\n')
  await t.test('rename preserves metadata and redirects through repeated moves',async ()=>{
    for(const nextSlug of ['memory','former']){
      assert.equal((await call('commit',{...rename,nextSlug})).code,409)
    }
    assert.equal(pending,undefined)
    conflict=true
    assert.equal((await call('commit',rename)).code,409)
    assert.equal(currentSlug,'baichuan')
    conflict=false
    const moved=await call('commit',{...rename,body:parse(md).body})
    assert.equal(moved.code,200)
    assert.equal(moved.data.sha,'new-blob')
    assert.equal(moved.data.slug,'poem')
    assert.deepEqual(parse(articleText),parse(md))
    assert.equal((await call('commit',{...rename,slug:'poem',nextSlug:'notes'})).code,200)
    assert.equal(parse(articleText).body,'正文')
    assert.deepEqual(aliases,{former:2,baichuan:1,poem:1})
    assert.equal((await call('commit',{...rename,slug:'notes',nextSlug:'baichuan'})).code,200)
    assert.deepEqual(aliases,{former:2,notes:1,poem:1})
  })
  await call('logout',{})
  assert.equal((await call('comments',{action:'comment',body:'留言'})).code,401)
  assert.equal((await call('session')).code,401)
})
