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
