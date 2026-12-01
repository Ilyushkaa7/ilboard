export function prepareInsertion(source, start, end, snippet) {
  if (start !== end || /^(['"])[\s\S]*\1$/.test(snippet.trim())) return { from:start, to:end, text:snippet };
  const lineStart = source.lastIndexOf('\n',start - 1) + 1;
  const prefix = source.slice(lineStart,start), indent = prefix.match(/^[ \t]*/)[0];
  const nextBreak = source.indexOf('\n',start), suffix = source.slice(start,nextBreak < 0 ? source.length : nextBreak);
  const text = snippet.split('\n').map((line,i) => i ? indent + line : line).join('\n');
  return { from:start, to:end, text:(prefix.trim() ? '\n' + indent : '') + text + (suffix.trim() ? '\n' + indent : '') };
}
