// JSON separates the approval preview from later mutations of the input
// or of a locally configured MCP server.
export function snapshot(spec, args) {
  const input = args || {};
  const params = spec.server ? {server:spec.server,name:spec.original,arguments:input} : input;
  return JSON.parse(JSON.stringify(params));
}

export function receipt(operation,result) {
  const failed = result.jobId ? ["failed","timed_out"].includes(result.state) :
    operation === "command" ? result.exitCode !== 0 || result.timedOut || result.cancelled :
    result.isError === true;
  return {output:JSON.stringify(result), ...(failed ? {isError:true} : {})};
}
