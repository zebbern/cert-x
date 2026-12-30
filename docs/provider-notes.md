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

## If the list is empty

Check the connection URL and key. If the endpoint does not list models, use **Set model IDs** and enter the exact IDs from your provider. Separate them with spaces, commas or new lines. cert-x keeps up to 40 unique IDs in the order entered. These entries replace the discovered list.

A temporary network or server error can use a cached list from the same configuration. Editing a connection invalidates the old catalog. If you edit a provider while a request is being prepared, retry the action after the new provider is ready.

## If a reply stops

Check the last provider message and whether the stream actually finished. An HTTP success response alone does not establish that the whole reply arrived. To reproduce streaming problems without calling a hosted model, run `node --test tools/picker/tests/provider-stream.test.js` from the repository root.
