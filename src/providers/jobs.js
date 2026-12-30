const $ = id => document.getElementById(id);
const section = $("jobs-section");
let timer = null, busy = false, selected = null, lastList = "";
async function request(op, extra = {}) {
  const response = await chrome.runtime.sendMessage({ type: "KI_WORKSPACE", op, ...extra });
  if (!response?.ok) throw Error(response?.error || "Job request failed.");
  return response.result;
}
async function refresh() {
  if (!section.open || document.hidden) return;
  if (selected) void readOutput(selected);
  if (busy) return;
  busy = true;
  try {
    const data = await request("jobs");
    $("jobs-status").textContent = data.available ? (data.jobs.length ? "" : "No background commands yet.") : /Unknown native operation/.test(data.error) ? "Update the native host to use background jobs." : data.error;
    const key = JSON.stringify(data.jobs);
    if (key !== lastList) {
      lastList = key; $("jobs-list").replaceChildren();
      for (const job of data.jobs.slice().reverse()) {
        const row = document.createElement("div"); row.className = "row";
        const main = document.createElement("div"); main.className = "row-main";
        const info = document.createElement("div"), title = document.createElement("h3"), detail = document.createElement("p");
        title.textContent = job.command || "Command"; title.title = job.command; detail.className = "meta"; detail.title = job.cwd || "";
        detail.textContent = job.state.replaceAll("_", " ") + (job.cwd ? " · " + job.cwd.split(/[\\/]/).pop() : "") + (job.startedAt ? " · " + new Date(job.startedAt).toLocaleTimeString() : "") + (job.exitCode !== null && job.exitCode !== undefined ? " · exit " + job.exitCode : "");
        info.append(title, detail); main.append(info);
        const actions = document.createElement("div"); actions.className = "actions";
        const show = document.createElement("button"); show.textContent = "Output"; show.type = "button";
        show.onclick = () => {
          selected = { id: job.jobId, cursor: 0, output: "" };
          $("job-output-state").textContent = job.state;
          $("job-output").textContent = "";
          $("job-output-panel").hidden = false;
          void readOutput(selected);
        };
        actions.append(show);
        if (["running", "cancelling"].includes(job.state)) {
          const stop = document.createElement("button"); stop.type = "button"; stop.textContent = "Stop"; stop.disabled = job.state === "cancelling";
          stop.onclick = async () => { stop.disabled = true; try { await request("job_cancel", { id: job.jobId }); lastList = ""; } catch (error) { $("jobs-status").textContent = error.message; stop.disabled = false; } };
          actions.append(stop);
        }
        row.append(main, actions); $("jobs-list").append(row);
      }
    }
  } catch (error) { $("jobs-status").textContent = error.message; }
  finally { busy = false; }
}
async function readOutput(view) {
  if (view.reading || !section.open || document.hidden) return;
  view.reading = true;
  try {
    const data = await request("job_read", { id: view.id, cursor: view.cursor });
    if (selected !== view) return;
    if (data.truncated) view.output += "\n[Earlier output was evicted]\n";
    view.output += data.chunks.map(chunk => (chunk.stream === "stderr" ? "[stderr] " : "") + chunk.text).join("");
    view.cursor = data.nextCursor;
    if (view.output.length > 262144) view.output = "[Earlier preview omitted]\n" + view.output.slice(-250000);
    $("job-output").textContent = view.output || "No output yet.";
    $("job-output-state").textContent = data.state + (data.hasMore ? " · reading more…" : "");
  } catch (error) {
    if (selected !== view) return;
    $("job-output").textContent = error.message;
    selected = null;
  } finally { view.reading = false; }
}
function stopRefresh() {
  clearInterval(timer);
  timer = null;
}
function syncRefresh() {
  if (!section.open || document.hidden) return stopRefresh();
  if (timer !== null) return;
  void refresh();
  timer = setInterval(refresh, 2000);
}
$("job-output-close").onclick = () => { selected = null; $("job-output-panel").hidden = true; };
$("jobs-open").onclick = () => {
  section.showModal();
  syncRefresh();
};
$("jobs-close").onclick = () => section.close();
section.addEventListener("close", stopRefresh);
document.addEventListener("visibilitychange", syncRefresh);
window.addEventListener("pagehide", stopRefresh);
window.addEventListener("pageshow", syncRefresh);
syncRefresh();
