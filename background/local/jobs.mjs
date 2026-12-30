// The workspace serializes updates alongside output metadata. Transcripts
// stay with the native host; this list is the settings page's recent history.
const key = "ki_command_jobs";
const active = state => state === "running" || state === "cancelling";
const terminal = new Set(["completed", "failed", "cancelled", "timed_out"]);

export async function record(storage, result) {
  const { chunks, command, ...metadata } = result;
  const jobs = (await storage.get(key))[key] || [];
  const previous = jobs.find(job => job.jobId === result.jobId);
  const finished = terminal.has(previous?.state);
  if (finished && active(result.state)) return false;

  // Keep the existing settings history format: a short command preview
  // for each of the 64 most recent jobs, independent of host output size.
  const next = jobs.filter(job => job.jobId !== result.jobId);
  next.push({ ...metadata, command: String(command || "").slice(0, 180) });
  await storage.set({ [key]: next.slice(-64) });
  return !finished && terminal.has(result.state);
}

export async function reconcile(storage, current, observedAt) {
  const jobs = (await storage.get(key))[key] || [];
  const present = current && new Set(current.map(job => job.jobId));
  const error = present ? "Native host disconnected or restarted." : "Native host disconnected.";
  const next = jobs.map(job => {
    if (!active(job.state)) return job;
    // A job can start during a list request. Preserve the existing two-second
    // grace period for snapshots. An explicit disconnect is immediate.
    if (!present || (job.startedAt < observedAt - 2000 && !present.has(job.jobId)))
      return { ...job, state: "interrupted", error };
    return job;
  });
  await storage.set({ [key]: next });
  return next;
}
