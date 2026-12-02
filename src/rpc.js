// RPC over Vite's HMR websocket, so tools outside the browser (tools/fields-mcp.mjs) can call window.fields.
// Keep this module tiny and stable: its websocket listener lives as long as this file is not edited, so a hot
// reload of everything else never drops a call in flight. Calls go through the window.fields proxy, which waits
// for pending hot updates first.
if (import.meta.hot) {
  const hot = import.meta.hot;
  const id = (window.__fieldsRpcId ??= crypto.randomUUID());
  const hello = () => hot.send('fields:hello', {
    id, visible: document.visibilityState === 'visible', focused: document.hasFocus(), href: location.href,
  });
  hello();
  document.addEventListener('visibilitychange', hello);
  addEventListener('focus', hello);
  addEventListener('blur', hello);
  hot.on('vite:ws:connect', hello);

  hot.on('fields:rpc', async ({ rid, target, method, args }) => {
    if (target !== id) return;
    try {
      for (let i = 0; !window.fields && i < 500; i++) await new Promise((r) => setTimeout(r, 10));
      if (!window.fields) throw new Error('window.fields is not ready (did the app fail to boot? check the page)');
      const v = window.fields[method];
      if (v === undefined) throw new Error(`fields.${method} does not exist. Try "help".`);
      const value = typeof v === 'function' ? await v(...(args || [])) : v;
      hot.send('fields:rpc-result', { rid, ok: true, value: JSON.parse(JSON.stringify(value ?? null)) });
    } catch (e) {
      hot.send('fields:rpc-result', { rid, ok: false, error: String(e?.stack || e) });
    }
  });
}
