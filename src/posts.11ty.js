export default class Posts {
  data(){return {permalink:'posts.json',eleventyExcludeFromCollections:true}}
  render({posts}){return JSON.stringify(posts)}
}
