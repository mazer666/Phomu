// swift-tools-version: 5.9
//
// The Swift package of the Apple shells.
//
// WHAT: `PhomuShell` is the shared SwiftUI shell of the Apple tracks — the
// iOS/iPadOS application and the macOS application use the same views, the
// same controller and the same texts. `PhomuApp` is the application entry
// point of the iOS/iPadOS track.
//
// WHY the macOS shell depends on this package: the two shells are one shell
// family. A second copy of the views would be a second implementation of the
// product, and rule `SHELL-114` forbids a second implementation of a rule.
//
// WHY the linker flags live here and not in the bridge package: a package
// that is used as a dependency may not carry unsafe flags. The flags below
// link the Rust library of the core into the executable and into the test
// bundle.
//
// WHY the directory of the Rust library can be overridden: the tests and the
// development build run against the debug library of the workspace. The
// variable `PHOMU_RUST_LIBRARY_DIRECTORY` points the build at another
// directory (a release build, a CI cache).

import PackageDescription
import Foundation

let packageDirectory = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let repositoryRoot = packageDirectory.deletingLastPathComponent().deletingLastPathComponent()

let rustLibraryDirectory = ProcessInfo.processInfo.environment["PHOMU_RUST_LIBRARY_DIRECTORY"]
    ?? repositoryRoot.appendingPathComponent("target/debug").path

// WHY the static library: an iOS build links the archive of the core, not
// the dynamic library — a dynamic library is not a deliverable of the App
// Store. The variable names the archive when it is built.
let rustStaticLibrary = ProcessInfo.processInfo.environment["PHOMU_RUST_STATIC_LIBRARY"]

let rustLinkArguments: [String] = {
    if let rustStaticLibrary {
        return ["-L\(rustLibraryDirectory)", rustStaticLibrary]
    }
    return [
        "-L\(rustLibraryDirectory)",
        "-lphomu_ffi",
        "-Xlinker", "-rpath",
        "-Xlinker", rustLibraryDirectory
    ]
}()

let rustLinkerSettings: [LinkerSetting] = [
    .unsafeFlags(rustLinkArguments)
]

let package = Package(
    name: "PhomuApple",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(name: "PhomuShell", targets: ["PhomuShell"])
    ],
    dependencies: [
        // WHY the name: the identity of a path dependency is the last part of
        // its path — "swift". The name below gives the dependency the name
        // the shell reads.
        .package(name: "PhomuBridge", path: "../../platform/phomu-ffi/bindings/swift")
    ],
    targets: [
        .target(
            name: "PhomuShell",
            dependencies: [
                .product(name: "PhomuBridge", package: "PhomuBridge")
            ],
            resources: [
                .copy("Resources")
            ]
        ),
        .executableTarget(
            name: "PhomuApp",
            dependencies: ["PhomuShell"],
            linkerSettings: rustLinkerSettings
        ),
        .testTarget(
            name: "PhomuTests",
            dependencies: ["PhomuShell"],
            path: "PhomuTests",
            linkerSettings: rustLinkerSettings
        )
    ]
)
