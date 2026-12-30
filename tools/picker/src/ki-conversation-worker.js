async function kiCaptureLimits(url,response) {
  if (!response?.headers?.get) return;
  const snapshot = rateSnapshot(response.headers,response.status);
  if (!snapshot && !response.ok) return;
  const endpoint = new URL(url);
  const connections = (await readConnections()).filter(conn=>{
    try {
      const host = new URL(connectionHost(conn));
      return host.origin === endpoint.origin &&
        endpoint.pathname.startsWith(host.pathname.replace(/\/+$/,"") + "/");
    } catch { return false; }
  });
  // Two accounts on one endpoint can have different limits. Never attach
  // a service's allowance to a provider unless we know which one it is.
  if (connections.length !== 1) return;
  const key="ki_limits:"+connections[0].id;
  if (snapshot) await chrome.storage.session.set({[key]:snapshot});
  else await chrome.storage.session.remove(key);
}

if (chrome.commands?.onCommand) chrome.commands.onCommand.addListener(async (command,tab)=>{
  if (command!=="focus-chat" && command!=="stop-reply") return;
  const windowId = tab?.windowId ?? (await chrome.windows.getLastFocused()).id;
  if (command==="focus-chat") {
    // Request the panel in the shortcut's user gesture. Session storage also
    // reaches a composer that hasn't yet mounted on a cold start.
    const show=vc(windowId);
    await chrome.storage.session.set({["ki_focus:"+windowId]:Date.now()});
    await show;
  } else {
    await chrome.runtime.sendMessage({type:"KI_STOP_REPLY",windowId}).catch(()=>{});
  }
});
