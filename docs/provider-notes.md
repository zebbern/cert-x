# Choosing a model

A model choice includes both the provider connection and the model ID. Two providers can list the same model. Give those connections distinct names in **Settings → Models** so you can tell them apart in the picker.

## Which model receives a request?

| Action | Model used |
|---|---|
| Send a chat message, summarize a recording or run `/compact` | The chat choice, then a workspace choice, then the profile choice, then the app default. |
| Explain or Translate selected text | The app default, even when another model is pinned to an open chat. |
| Run a scheduled writing prompt | The model saved with the schedule. |
| Choose **Retry with** after a failed turn | The model on that button, for this chat only. |

The order applies when a choice is unset. If a saved model is missing, choose an available model before sending. When there is no preference, the first available model follows the saved provider order, regardless of which server responds fastest.

## What the model supports

OpenRouter connections use the [catalog available to your API key](https://openrouter.ai/docs/api_reference/models). Custom gateways keep their own model-list endpoint. [Batch variants](https://openrouter.ai/docs/guides/routing/model-variants/overview) run asynchronously, so IDs ending in `:batch` stay out of the live picker. If you saved a batch ID, edit the connection and choose a live model. cert-x keeps your saved list until you change it.

**Chat only** means the model can answer messages without browser, computer or MCP tools. The model card shows reported input types, the context window and the maximum output size. An announced retirement date also appears above the composer. For an alias, **Default route** shows the catalog target. Hover over a reply to see the actual model if the provider returned a different ID.

Hover over the context ring or focus it with the keyboard. **Last reply** covers the model calls behind the latest answer. **Conversation** includes all reported charges for that chat, including summaries, interrupted requests with a price and earlier turns you edited. **Summaries** shows the portion of the conversation cost used for compaction. A fraction such as `2/3` means two of three recorded requests reported prices. A missing price stays unknown. Reasoning tokens count toward output and cached tokens count toward input.

While you compose, the ring previews the next request. Focus or hover over it to see how the draft affects the total. The estimate includes text, readable files, media, instructions and available tools. When the same model has reported usage, cert-x starts with that measurement and adds the pending input. Otherwise, it estimates history and the current prompt locally. A request above the window shows the estimated excess. Estimates never determine the bill.

Media estimates use image dimensions, clip duration, and page count plus extracted text for native PDFs. The preview uses locally available tool descriptions. The final count can change as tools connect or the provider processes a file. Automatic summaries leave the pending question and its files for the answer. A first question has no earlier work to summarize.

## Adjust reasoning

Open the model menu and choose an option on the model card, or use the control beside the current model. On narrow panels the control may appear as a small bar chart. **Auto** leaves the decision to the provider. You can change the setting for the next message without starting a new chat.

For OpenRouter, the picker reads each model's [advertised reasoning options](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens#discovering-per-model-reasoning-options). Variants such as `:free` can differ from the base model. Some models offer only **On** and **Off**. Others require reasoning and offer several levels. If there is no known adjustment, cert-x hides the control. Higher effort can take longer and use more tokens.

cert-x remembers the choice separately for each model on each connection. Explain, Translate and scheduled writing use the setting for the model that handles the request. If a saved level is no longer available, cert-x uses **Auto**.

## If the list is empty

Check the connection URL and key. If the endpoint does not list models, use **Set model IDs** and enter the exact IDs from your provider. Separate them with spaces, commas or new lines. Manual IDs replace the discovered list and keep the order you entered. Leave this field blank to search all live chat models available to your OpenRouter connection. Other providers show up to 40 models.

cert-x uses a matching saved model immediately. Opening the panel or the model menu refreshes the catalog in the background. A temporary network or server error can use the saved list. A confirmed authorization failure clears it. Editing a connection invalidates the old catalog. If you edit a provider while a request is being prepared, retry the action after the new provider is ready.

## If a reply stops

Before any readable text appears, cert-x can retry a temporary provider error twice. It respects the provider’s retry delay. **Stop** also works during provider discovery, tool setup, cooldowns and compaction. It cannot undo actions already completed.

If a stream disconnects, Chrome closes mid-answer, or you stop a reply after text appears, **Continue** picks up from the saved text. A sudden exit may lose the last unsaved words. When the provider reaches its output limit, the warning stays with the answer in history, copied text and exports. Opening history never starts a request.

Queued messages normally send in order after a successful reply. Stopping a reply, a failure or an incomplete answer pauses the queue. Choose **Resume queue** to send the waiting messages. **Continue** leaves your draft, files and paused queue alone. The queue belongs to the current browser session.

Only the current failed turn offers **Edit this turn** or **Retry**. Send or clear an existing draft before editing. A rejected new file stays available to replace or remove. If the provider clearly rejects the format of a single older attachment and the follow-up succeeds without it, cert-x remembers that omission for the same model and connection. An explicit retry, a different model or a new attachment can use the original format again.

Check the last provider message and whether the stream actually finished. An HTTP success response alone does not establish that the whole reply arrived. To reproduce streaming problems without calling a hosted model, run `node --test tools/picker/tests/provider-stream.test.js` from the repository root.
