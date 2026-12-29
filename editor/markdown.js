import MarkdownIt from 'markdown-it'
import {isEmoticon} from './emoticons.js'

export const md=new MarkdownIt({html:false,linkify:false})
const renderImage=md.renderer.rules.image
md.renderer.rules.image=(tokens,index,options,env,renderer)=>{
  const image=tokens[index]
  const src=image.attrGet('src')
  if(!isEmoticon(src)){
    const alt=renderer.renderInlineAsText(image.children,options,env)
    return md.utils.escapeHtml('!['+alt+']('+src+')')
  }
  image.attrSet('class','emoticon')
  image.attrSet('loading','lazy')
  image.attrSet('referrerpolicy','no-referrer')
  return renderImage(tokens,index,options,env,renderer)
}
