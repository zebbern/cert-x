// Reuse the highlighted prefix while the rest of a reply streams. Delay
// re-tokenizing until a short burst of text has settled.
const highlightDelayMs = 150;

function HighlightedCode({className, text}) {
  const language = syntaxLanguage(/language-(\S+)/.exec(className ?? "")?.[1]);
  const code = text.endsWith("\n") ? text.slice(0,-1) : text;
  const [rendered, setRendered] = React.useState(() => {
    const lines = language && cachedTokens(language, code);
    return lines ? {language, code, lines} : null;
  });
  React.useEffect(() => {
    if (!language || (rendered?.language === language && rendered.code === code)) return;
    let current = true;
    const timer = setTimeout(async () => {
      const lines = await highlightTokens(language, code);
      if (current && lines) setRendered({language, code, lines});
    }, rendered ? highlightDelayMs : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [language, code, rendered]);

  if (!rendered || rendered.language !== language || !code.startsWith(rendered.code)) {
    return jsx("code",{className,children:code});
  }
  return jsxs("code",{
    className: className ? className + " wb-rt-hl" : "wb-rt-hl",
    children: [
      rendered.lines.map((line, index) => jsxs("span",{
        children: [
          index > 0 && "\n",
          line.map((token, column) => jsx("span",{style:token.htmlStyle, children:token.content},column)),
        ],
      }, index)),
      code.slice(rendered.code.length),
    ],
  });
}
