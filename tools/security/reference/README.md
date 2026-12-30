# Verification references

`baseline.json` pins the unmodified supplied PTK v10 extension used by differential browser tests. The reference preparation helper verifies the full source-tree digest before accepting an oracle, including paths supplied through `PTK_REFERENCE_ROOT`.

To restore the pinned copy: download `https://github.com/DenisPodgurskii/pentestkit/archive/f3e5bb9aa0.zip` (upstream branch `10.0.0-release` at commit `f3e5bb9aa0`, 2026-10-22; later commits change the tree and fail the digest), extract it as `pentestkit-10.0.0-release` beside the repository (the default is `../insp/pentestkit-10.0.0-release`), and confirm with `node tools/security/prepare-reference.cjs`. `dast-differential.test.mjs` and `investigation-api.test.mjs` load modules from it and fail at load when it is absent.

Current acceptance tests live in `tools/security/tests`, `tools/picker/tests`, `tools/host/tests`, `src/providers/*.test.js`, and the compatibility tests in `tools/ptk`. The previous two-extension companion implementation and its tests were removed on 2026-10-29 because they targeted code that no longer exists; git history keeps them (last present at a81b057).
