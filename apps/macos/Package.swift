// swift-tools-version: 5.9
//
// The Swift package of the macOS shell.
//
// WHAT: `PhomuMac` is the desktop part of the Apple shell — the keyboard
// operation and the window behaviour. `PhomuMacApp` is the application.
//
// WHY the shell itself comes from the iOS package: the two shells are one
// shell family (`SHELL-105`, `SHELL-106`). The views, the controller and the
// texts live in `apps/ios-ipados`; a second copy of them in the desktop
// package would be a second implementation of the product.
//
// WHY the linker flags live here: a package that is used as a dependency may
// not carry unsafe flags. The flags below link the Rust library of the core
// into the executable and into the test bundle.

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
    name: "PhomuMac",
    platforms: [
        .macOS(.v14)
    ],
    products: [
        .library(name: "PhomuMac", targets: ["PhomuMac"])
    ],
    dependencies: [
        // WHY the name: the identity of a path dependency is the last part of
        // its path. The name below gives the dependency the name the shell
        // reads.
        .package(name: "PhomuApple", path: "../ios-ipados")
    ],
    targets: [
        .target(
            name: "PhomuMac",
            dependencies: [
                .product(name: "PhomuShell", package: "PhomuApple")
            ]
        ),
        .executableTarget(
            name: "PhomuMacApp",
            dependencies: [
                "PhomuMac",
                .product(name: "PhomuShell", package: "PhomuApple")
            ],
            linkerSettings: rustLinkerSettings
        ),
        .testTarget(
            name: "PhomuMacTests",
            dependencies: [
                "PhomuMac",
                .product(name: "PhomuShell", package: "PhomuApple")
            ],
            path: "PhomuMacTests",
            linkerSettings: rustLinkerSettings
        )
    ]
)
