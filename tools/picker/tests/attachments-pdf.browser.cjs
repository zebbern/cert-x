const assert = require("node:assert/strict");
const { withProfile } = require("./chat-ui-fixture.cjs");
const pdfFixtures = require("./attachments-pdf-fixture.cjs");

withProfile(open => open(false, async (page, reply, requests) => {
  const { mixed, scan, blank } = await pdfFixtures(page.context());
  // Printing the fixtures opens and closes a separate tab. Return to the
  // actual panel before typing so Chromium can run its layout callbacks.
  await page.bringToFront();
  await page.waitForFunction(() => document.visibilityState === "visible");
  await page.setViewportSize({ width: 320, height: 760 });
  const trackDraft = () => page.evaluate(() => chrome.storage.session.onChanged.addListener(changes => {
    for (const { newValue } of Object.values(changes)) {
      if (Array.isArray(newValue?.attachments)) window.testSavedFiles = newValue.attachments;
    }
  }));
  await trackDraft();
  const input = page.locator(".wb-file-input"), tray = page.locator(".wb-att-tray");
  const dialog = page.locator(".ki-pdf-dialog[open]"), send = page.locator(".wb-send");
  const review = name => page.getByRole("button", { name: "Review " + name + " ·" });
  const remove = async () => {
    await tray.hover();
    await tray.getByRole("button", { name: "Remove attachment" }).click();
    await tray.waitFor({ state: "detached" });
  };
  await page.locator(".wb-editor").fill("When is the meeting? Cite the page.");
  // Exercise the actual composer parser. A transient error must retain the
  // File for retry; that same File with a malformed PDF must fail permanently.
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      throw new DOMException("Busy","NotReadableError");
    };
  });
  const invalid = {name:"Invalid.pdf", mimeType:"application/pdf", buffer:Buffer.from("Invalid PDF")};
  await input.setInputFiles(invalid);
  const retry = page.getByRole("button", {name:"Retry Invalid.pdf"});
  await retry.click();
  await retry.waitFor({state:"detached"});
  const failed = page.locator(".ki-attachment-failures li").filter({hasText:invalid.name});
  await failed.waitFor();
  assert.equal(await retry.count(),0);
  assert.equal(await send.isDisabled(),true);
  await failed.getByRole("button", {name:/Remove attachment/}).click();
  await failed.waitFor({state:"detached"});

  // Count work dispatched to the real local OCR worker, without replacing
  // extraction or recording any image data.
  await page.evaluate(() => {
    window.testOcrPages = 0;
    window.Worker = class extends Worker {
      constructor(url, ...rest) {
        super(url, ...rest);
        this.isOcr = String(url).endsWith("/assets/pdf-ocr/worker.js");
      }
      postMessage(...args) {
        if (this.isOcr) window.testOcrPages++;
        return super.postMessage(...args);
      }
    };
  });
  const copy = { ...scan, name: "Copy.pdf" };
  await input.setInputFiles([scan, copy]);
  await review(copy.name).waitFor();
  await review(scan.name).click();
  assert.match(await dialog.locator("pre").innerText(), /Library meeting Saturday 123/);
  assert.match(await dialog.innerText(), /English OCR/);
  await dialog.getByRole("button", { name: "Close" }).click();
  const originalCard = tray.locator(".wb-file-card").filter({ hasText: scan.name });
  await originalCard.hover();
  await originalCard.getByRole("button", { name: "Remove attachment" }).click();
  await review(copy.name).click();
  await dialog.getByRole("img", { name: "Copy.pdf, p. 1" }).waitFor();
  assert.match(await dialog.locator("pre").innerText(), /Library meeting Saturday 123/);
  assert.equal(await page.evaluate(() => window.testOcrPages), 1, "one OCR pass for identical PDF bytes");
  await dialog.getByRole("button", { name: "Close" }).click();
  await remove();
  await input.setInputFiles(blank);
  const failures = page.locator(".ki-attachment-failures");
  await failures.getByText(/No readable text/).waitFor();
  assert.equal(await send.isDisabled(), true);
  await review(blank.name).click();
  assert.match(await dialog.locator("pre").innerText(), /No text detected/);
  await dialog.locator("img").waitFor();
  await dialog.press("Escape");
  // An in-progress parse is saved as an error without the final OCR reason.
  // Wait for the exact file and its recovery message before simulating reload.
  await page.waitForFunction(name => {
    const files = window.testSavedFiles;
    return files?.length === 1 && files[0].fileName === name && files[0].status === "error" &&
      files[0].error?.en?.includes("Reattach the PDF to review pages");
  }, blank.name);
  await page.reload();
  await failures.getByText(/Reattach the PDF to review pages/).waitFor();
  assert.equal(await review(blank.name).count(), 0);
  await trackDraft();
  await failures.getByRole("button", { name: /Remove attachment/ }).click();

  await input.setInputFiles(mixed);
  const card = review(mixed.name);
  await card.waitFor();
  assert.match(await card.innerText(), /Partial 2\/3/);
  await card.click();
  assert.equal(await dialog.locator("input").inputValue(), "3");
  assert.match(await dialog.innerText(), /Some pages have no readable text/);
  const previous = dialog.getByRole("button", { name: "Previous" });
  await previous.click();
  assert.match(await dialog.locator("pre").innerText(), /Library meeting Saturday 123/);
  await previous.click();
  assert.match(await dialog.locator("pre").innerText(), /April book club/);
  await dialog.locator("input").fill("3");
  const chart = dialog.getByRole("img", { name: "Minutes.pdf, p. 3" });
  await chart.waitFor();
  assert.ok(await dialog.evaluate(node => node.clientWidth >= node.scrollWidth));
  await dialog.getByRole("button", { name: "Attach page image" }).click();
  await page.waitForFunction(name => {
    const files = window.testSavedFiles;
    return files?.length === 2 && files.every(file => file.status === "ready") &&
      files.some(file => file.fileName === name) && files.some(file => file.kind === "image");
  }, mixed.name);
  await page.reload();
  assert.match(await card.innerText(), /Partial 2\/3/);
  await card.click();
  assert.match(await dialog.innerText(), /Some pages have no readable text/);
  assert.match(await dialog.innerText(), /English OCR can make mistakes/);
  assert.match(await dialog.innerText(), /Reattach the PDF/);
  await previous.click();
  assert.match(await dialog.locator("pre").innerText(), /Library meeting Saturday 123/);
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.locator(".wb-editor").fill("When is the meeting? Cite the page.");
  reply("Received the chart and minutes.");
  await send.click();
  await page.getByText("Received the chart and minutes.").last().waitFor();
  const user = requests.flatMap(request => request.messages).find(message =>
    message.role === "user" && JSON.stringify(message.content).includes("Library meeting Saturday 123"));
  assert.ok(user, "The local provider did not receive the OCR text");
  assert.ok(Array.isArray(user.content), "The provider should receive a multimodal message");
  const text = user.content.filter(part => part.type === "text").map(part => part.text).join("\n");
  assert.match(text, /2 of 3 pages.*Cite \[Minutes.pdf, p. N\]/);
  assert.match(text, /--- Page 1 ---\nApril book club/);
  assert.match(text, /--- Page 2 ---\n.*OCR.*\nLibrary meeting Saturday 123/);
  assert.match(text, /--- Page 3 ---\n\[No text detected\]/);
  const imageUrl = user.content.find(part => part.type === "image_url")?.image_url?.url;
  assert.match(imageUrl, /^data:image\/jpeg;base64,/);
  assert.ok(await page.evaluate(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const [r, g, b] = ctx.getImageData(image.width * 0.38, image.height * 0.13, 1, 1).data;
    return b > 100 && r < 30 && g < 30;
  }, imageUrl), "The attached image must contain the navy chart bar from the selected page");
  console.log("Offline scan, empty PDF, mixed pages, image selection, draft restore and final provider payload passed.");
})).catch(error => { console.error(error); process.exitCode = 1; });
