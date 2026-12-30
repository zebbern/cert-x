initialZoom()
  .then(zoom => {
    applyZoom(zoom);
    const component = kiWideId ? KiWideReader : SidePanel;
    ReactDOM.createRoot(document.getElementById("root")).render(
      jsx(React.StrictMode, {children: jsx(component, {})})
    );
  })
  .catch((error) => {
    globalThis.certXStartup?.fail(error);
    console.error(error);
  });
export {
  Jl as a,
  qr as c,
  sr as d,
  gF as i,
  Ur as l,
  yF as n,
  Yr as o,
  cF as r,
  Kr as s,
  _F as t,
  pr as u,
};
