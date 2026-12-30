// One worker processes pages in order and is terminated when the PDF closes.
importScripts("./tesseract-core-lstm.js");

async function openReader() {
  const [core, language] = await Promise.all([TesseractCore(), fetch("./eng.traineddata.gz")]);
  if (!language.ok) throw Error("Missing English OCR data");
  const raw = language.body.pipeThrough(new DecompressionStream("gzip"));
  core.FS.writeFile("/eng.traineddata", new Uint8Array(await new Response(raw).arrayBuffer()));
  const api = new core.TessBaseAPI();
  // This build contains only the LSTM engine. Let it locate text blocks itself.
  if (api.Init(null, "eng", 1) !== 0) throw Error("Could not initialize OCR");
  api.SetVariable("tessedit_pageseg_mode", "3");
  return { core, api };
}

let reader;
self.onmessage = async ({ data }) => {
  try {
    const { core, api } = await (reader ??= openReader());
    core.FS.writeFile("/input", new Uint8Array(data));
    try {
      if (api.SetImageFile(1, 0) !== 0 || api.Recognize(null) !== 0) throw Error("OCR failed");
      self.postMessage({ text: api.GetUTF8Text().trim() });
    } finally {
      core.FS.unlink("/input");
      api.Clear();
    }
  } catch {
    self.postMessage({ failed: true });
  }
};
