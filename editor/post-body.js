// Older MDXEditor drafts can start with this placeholder even after Cancel.
// Only strip the empty block at the start of the body, after the real header.
export function stripEmptyFrontmatter(body){
  return body.replace(/^---\r?\n"": ""\r?\n---(?:\r?\n(?:\r?\n)?|$)/,'')
}
