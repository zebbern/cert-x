function kiSameConnection(left, right) {
  return left?.id===right.id && JSON.stringify(left)===JSON.stringify(right);
}

// Shared by the model picker and worker. A request is reusable only while
// running and only for the exact same connection configuration.
function kiModelDiscovery({read, store, cached, classify, report}) {
  const pending=new Map();
  async function lookup(connection,entry) {
    const {id,label,presetId}=connection;
    let rows;
    try {
      rows=await read(connection);
      // A cache write should never turn a successful response into an
      // unavailable provider. A replaced lookup must not overwrite its cache.
      if (pending.get(id)===entry) await store(id,rows).catch(()=>{});
    } catch (error) {
      const {kind,status,requestId}=classify(error,label);
      const failure={connectionId:id,label,presetId,kind,status,requestId};
      if (kind==="network" || kind==="server") {
        const saved=await cached(id).catch(()=>null);
        if (saved) {
          rows=saved.models;
          await report({source:"discovery",cls:"discovery",presetId,status,requestId}).catch(()=>{});
        }
      }
      if (!rows) return {models:[],failures:[failure]};
    }
    return {models:rows.map(model=>({...model,connectionId:id})),failures:[]};
  }
  function fetchOne(connection) {
    const prior=pending.get(connection.id);
    if (prior && kiSameConnection(prior.connection,connection)) return prior.promise;
    const entry={connection};
    pending.set(connection.id,entry);
    entry.promise=lookup(connection,entry).finally(()=>{
      if (pending.get(connection.id)===entry) pending.delete(connection.id);
    });
    return entry.promise;
  }
  return async function catalog(connections,{connectionId,firstOnly=false,progress}={}) {
    const list=connectionId==null?connections:connections.filter(c=>c.id===connectionId);
    const slots=new Array(list.length);
    let left=list.length;
    function snapshot(){
      const first=slots.findIndex(s=>s?.models.length);
      const firstKnown=!left || (first>=0 && !slots.slice(0,first).includes(undefined));
      return {models:slots.flatMap(s=>s.models),failures:slots.flatMap(s=>s.failures),firstKnown,done:left===0};
    }
    const jobs=list.map(async (connection,i)=>{
      slots[i]=await fetchOne(connection);
      left--;
      if(progress)progress(snapshot());
      return slots[i];
    });
    if(!jobs.length && progress)progress(snapshot());
    if(firstOnly) {
      // Launch together but never choose a winner by network speed.
      for (const job of jobs) if ((await job).models.length) break;
    } else await Promise.all(jobs);
    return snapshot();
  };
}
