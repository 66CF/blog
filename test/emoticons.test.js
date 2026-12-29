import test from 'node:test'
import assert from 'node:assert/strict'
import {assetRoot,isEmoticon,parsePacks,emoticonMatch,searchEmoticons} from '../editor/emoticons.js'
import {md} from '../editor/markdown.js'

test('Artalk packs produce searchable, Markdown-safe image labels',()=>{
  const src=assetRoot+'flowerhd/花.webp'
  const packs=parsePacks([{name:'花！',type:'image',items:[
    {key:'flowerhd_花',val:src},
    {key:'other',val:'https://example.org/image.png'}
  ]}])
  assert.equal(packs[0].images.length,1)
  const image=packs[0].images[0]
  assert.equal(image.altText,'花！ · 花')
  assert.ok(image.search.includes('flowerhd'))
  const html=md.render('你好!['+image.altText+']('+image.src+')')
  assert.ok(html.includes(encodeURI(src)))
  assert.match(html,/alt="花！ · 花" class="emoticon" loading="lazy" referrerpolicy="no-referrer"/)
})

test('only emoticon paths may load images from Markdown',()=>{
  for(const src of [
    'https://emoticons.assets.hzchu.top.example.org/emoticons/a/1.png',
    'https://emoticons.assets.hzchu.top/other/a/1.png',
    assetRoot+'../1.webp',assetRoot+'%2e%2e/1.webp',assetRoot+'neko/a%2f1.webp',
    assetRoot+'neko/1.webp?track=1',assetRoot+'neko/bad%.gif','data:image/png;base64,abc'
  ]){
    assert.equal(isEmoticon(src),false)
    assert.doesNotMatch(md.render('![alt]('+src+')'),/<img/)
  }
  assert.throws(()=>parsePacks([]))
})

test('code and raw HTML stay inert and image labels are escaped',()=>{
  const src=assetRoot+'neko/1.gif'
  assert.doesNotMatch(md.render('`![cat]('+src+')` <img src="'+src+'">'),/<img/)
  assert.match(md.render('![" onerror="evil]('+src+')'),/alt="&quot; onerror=&quot;evil"/)
})

test('colon completion uses only the text up to the caret',()=>{
  assert.deepEqual(emoticonMatch(':',1),{start:0,end:1,query:''})
  assert.deepEqual(emoticonMatch('你好：加油后面',5),{start:2,end:5,query:'加油'})
  assert.deepEqual(emoticonMatch('🍉:NEKO',7),{start:2,end:7,query:'neko'})
  const image='![花]('+assetRoot+'flowerhd/花.webp)'
  assert.equal(emoticonMatch(image+':猫',image.length+2).start,image.length)
})

test('typing times, URLs, escaped colons and Markdown code does not start completion',()=>{
  for(const text of ['http:', 'https://blog.test:8080', '12:30','说明： 完成','\\:cat','::','`code:cat','```js\n:cat']){
    assert.equal(emoticonMatch(text,text.length),null,text)
  }
})

test('matches pack names and keys and ranks exact labels first',()=>{
  const packs=parsePacks([{name:'小猫',type:'image',items:['不开心','开心呀','开心'].map((label,i)=>({
    key:'neko_'+label,val:assetRoot+'neko/'+i+'.webp'
  }))}])
  assert.deepEqual(searchEmoticons(packs,'开心').map(i=>i.label),['开心','开心呀','不开心'])
  for(const term of ['','猫','neko'])assert.equal(searchEmoticons(packs,term).length,3)
  assert.deepEqual(searchEmoticons(packs,'xxx'),[])
})
