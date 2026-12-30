// Markdown and the panel must use the same React instance.
export {default as React} from "react";
export * as ReactDOM from "react-dom/client";
export * as jsxRuntime from "react/jsx-runtime";
export {createPortal, flushSync} from "react-dom";
export {clsx as mergeClasses} from "clsx";
export {default as Markdown} from "react-markdown";
export {default as githubMarkdown} from "remark-gfm";
export {default as hardBreaks} from "remark-breaks";
export {default as mathPlugin} from "remark-math";
export {default as renderMath} from "rehype-katex";
export {visit} from "unist-util-visit";
