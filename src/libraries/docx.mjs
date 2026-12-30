import mammoth from "mammoth/mammoth.browser.js";

// Extract text only. The composer owns size limits and localized failure messages.
export async function extractDocx(file) {
  const {value} = await mammoth.extractRawText({arrayBuffer: await file.arrayBuffer()});
  return value.trim();
}
