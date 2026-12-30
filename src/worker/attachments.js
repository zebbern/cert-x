var AF = {
  kind: `user`,
};
function jF(e) {
  let t = [],
    n = [];
  for (let r of e)
    if (r.kind === `image`)
      (r.payload &&
        t.push({
          type: `image_url`,
          attachmentName: r.fileName || "image",
          attachmentId: r.id,
          media:r.media,
          imageUrl: {
            url: r.payload,
          },
        }),
        n.push(`[Image: ${r.fileName ?? `image`}${PF(r)}]`));
    else if (r.kind === "file" && (r.nativePdf || mediaType(r.fileName, r.mimeType))) {
      const mimeType = r.nativePdf ? "application/pdf" : mediaType(r.fileName, r.mimeType);
      const input = r.nativePdf ? "file" : mimeType.split("/")[0];
      t.push({type:"attachment_ref", input, id:r.id, mimeType, name:r.fileName, media:r.media, fallback:r.payload});
      n.push(`[${input}: ${r.fileName}${PF(r)}]`);
    } else if (r.kind === `selection`) {
      if (!r.payload) continue;
      let e = r.source?.url ? ` — ${NF(r.source.url)}` : ``,
        t = r.source?.title ? `"${r.source.title}"` : `page`,
        i =
          r.context?.includes(`⟦`) === !0
            ? `[Page text around the selection, which is marked ⟦…⟧ (the marks are not part of the page — leave them out when quoting)]`
            : `[Page text around the selection]`,
        a = r.context && UP(r.context).trim() !== r.payload.trim() ? `\n\n${i}\n${r.context}` : ``;
      n.push(`[Selected from ${t}${e}]\n${r.payload}${a}`);
    } else {
      let e = r.payload ? `\n${r.payload}` : ``;
      n.push(`[File: ${r.fileName ?? `file`}${PF(r)}]${e}`);
    }
  return {
    imageParts: t,
    blocks: n,
  };
}
function MF(e) {
  return e.length === 0
    ? ``
    : `<context>\n${e.join(`

`)}\n</context>\n\n`;
}
function NF(e) {
  try {
    return decodeURI(e);
  } catch {
    return e;
  }
}
function PF(e) {
  let t = [e.mimeType || null, e.fileSize == null ? null : `${e.fileSize} bytes`]
    .filter((e) => e !== null)
    .join(`, `);
  return ` | attachment_id: ${e.id}${t ? ` | ${t}` : ``}`;
}
function messagesFromTimeline(e) {
  return LF(IF(e));
}
function IF(e) {
  let t = [];
  for (let n of e)
    if (n.kind === `user`) {
      let e = jF(
          (n.attachments ?? []).map((e) => ({
            ...e,
            payload: e.kind === `image` ? e.imageUrl : e.text,
          }))
        ),
        r = [...e.imageParts],
        i = MF(e.blocks);
      ((i += withoutMentions(n.text)),
        (i.trim().length > 0 || r.length === 0) &&
          r.push({
            type: `text`,
            text: i,
          }),
        t.push({
          role: `user`,
          content: r,
          toolCalls: [],
          origin: n.origin ?? AF,
        }));
    } else
      n.kind === `assistant` && n.text.length > 0
        ? t.push({
            role: `assistant`,
            content: [
              {
                type: `text`,
                text: n.text,
              },
            ],
            toolCalls: [],
          })
        : n.kind === `compaction` &&
          t.push({
            role: `user`,
            content: [
              {
                type: `text`,
                text: contextSummary(n.summary),
              },
            ],
            toolCalls: [],
            origin: {
              kind: `compaction_summary`,
            },
          });
  return t;
}
function LF(e) {
  let t = -1;
  for (let n = e.length - 1; n >= 0; n--)
    if (e[n].origin?.kind === `compaction_summary`) {
      t = n;
      break;
    }
  if (t === -1) return e;
  let n = e.slice(0, t),
    r = e[t],
    i = e.slice(t + 1),
    a = fitUserMessages(userMessages(n)),
    o = a.elided
      ? {
          role: `user`,
          content: [
            {
              type: `text`,
              text: omissionNotice(a.omittedTokens),
            },
          ],
          toolCalls: [],
          origin: {
            kind: `injection`,
            variant: elisionMarker,
          },
        }
      : null;
  return [...(o === null ? [...a.head, ...a.tail] : [...a.head, o, ...a.tail]), r, ...i];
}
function RF(e, t) {
  for (let n = e.length - 1; n >= 0; --n)
    if (e[n].kind === `user`) {
      let r = e.slice();
      return (
        (r[n] = {
          ...e[n],
          text: t,
        }),
        r
      );
    }
  return e;
}

class AttachmentUnavailable extends Error {
  constructor(names) {
    super("One or more attachments could not be used.");
    this.files = [...new Set(names)].join(", ");
  }
}

// Only the worker needs the original bytes. Keep media references in the
// transcript so a later turn can adapt if the provider changes its inputs.
async function resolveMessageMedia(messages, selection, chatId, compacting = false, signal, onOmission, retry = false) {
  signal?.throwIfAborted();
  const omitted = new Set();
  // The omission belongs to the chat's history. Undoing that turn also
  // removes the decision. Changing a connection or model gets a fresh try.
  const rejected = new Set();
  if (!retry) for (const row of UI.get(chatId)?.timeline ?? []) {
    if (row.mediaKey) rejected.add(row.mediaKey);
  }
  const current = compacting ? null : messages.findLast(keepUserMessage);
  const result = [];
  for (const message of messages) {
    if (!message.content.some(part=>part.type === "attachment_ref" || part.attachmentName)) {
      result.push(message);
      continue;
    }
    const content = [];
    for (const part of message.content) {
      const id = part.type === "attachment_ref" ? part.id : part.attachmentId;
      const mediaKey = id && contextSource(selection) + ":" + id;
      if (message !== current && mediaKey && rejected.has(mediaKey)) {
        const type = part.input === "file" ? "file" : part.input ? part.input+"_url" : part.type;
        content.push(omittedPart(type,part.fallback));
        continue;
      }
      if (part.type !== "attachment_ref") {
        if (part.attachmentName && supportsInput(selection.capabilities,"image") === false) {
          if (message === current) throw new AttachmentUnavailable([part.attachmentName]);
          omitted.add(part.attachmentName);
        }
        content.push(part.attachmentName ? {...part,mediaKey,currentAttachment:message === current} : part);
        continue;
      }
      const supported = (part.input === "file" || selection.route === "chat-completions") &&
        supportsInput(selection.capabilities, part.input);
      const original = supported && await untilAborted(AN(chatId, part.id),signal);
      if (!original?.data) {
        if (part.fallback || message !== current) {
          omitted.add(part.name);
          content.push({type:"text", text:part.fallback || `[Earlier ${part.input} unavailable: ${part.name}]`});
          continue;
        }
        throw new AttachmentUnavailable([part.name]);
      }
      content.push({...originalMediaPart(part, original.data),media:part.media,mediaKey,attachmentName:part.name,currentAttachment:message === current});
    }
    result.push({...message, content});
  }
  if (omitted.size) onOmission?.({type:"media.omitted",uuid:crypto.randomUUID(),files:[...omitted].join(", ")});
  return compatibleImages(result, selection.capabilities);
}

function originalMediaPart(part, data) {
  if (part.input === "audio") {
    const encoding = part.mimeType.split("/")[1].replace(/^x-/, "");
    const format = ({mpeg:"mp3", mp4:"m4a", wave:"wav"})[encoding] ?? encoding;
    return {type:"audio_url", audioUrl:{format, data}};
  }
  const url = `data:${part.mimeType};base64,${data}`;
  if (part.input === "file") return {type:"file",file:{filename:part.name,file_data:url},fallback:part.fallback};
  return {type:"video_url", videoUrl:{url}};
}

function compatibleImages(messages, capabilities) {
  if (supportsInput(capabilities, "image") !== false) return messages;
  return messages.map(message => !message.content.some(part => part.type === "image_url") ? message : {
    ...message, content:message.content.map(part => part.type === "image_url"
      ? {type:"text",text:"[Image unavailable to this model]"} : part),
  });
}
