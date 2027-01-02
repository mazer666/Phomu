# The Swift bindings of the bridge

This directory is the **generated artefact** of the bridge `phomu-ffi`. The
files are written by `uniffi-bindgen` and are committed like the Kotlin
bindings in `../kotlin` — a checkout builds the Apple shells without the
toolchain of the base.

| File                                      | What it is                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `PhomuBridge.swift`                       | The generated Swift API of the core                                                   |
| `PhomuBridgeFFI.h`                        | The generated C header of the low-level interface                                     |
| `PhomuBridgeFFI.modulemap`                | The generated module map of the header                                                |
| `uniffi.toml`                             | The configuration of the generator                                                    |
| `Package.swift`                           | The Swift package that turns the artefact into a library                              |
| `Sources/PhomuBridgeFFI/module.modulemap` | The module map inside the package — the same content, at the place SwiftPM expects it |

**Never edit the generated files by hand.** Regenerate them:

```bash
apps/ios-ipados/scripts/generate-bindings.sh
```

The Rust library of the core is **not** linked by this package: a package that
is used as a dependency may not carry unsafe linker flags. The shells
(`apps/ios-ipados`, `apps/macos`) carry the flags that link the library.
