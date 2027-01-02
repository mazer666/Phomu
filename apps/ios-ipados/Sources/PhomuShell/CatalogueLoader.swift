import Foundation
import PhomuBridge

/// The failure of the catalogue loader.
public enum CatalogueError: Error, Equatable {
    /// The application does not carry the catalogue artefact.
    case artefactMissing
}

/// The loader of the catalogue artefact.
///
/// WHAT: it reads the artefact of the release and hands the bytes over to
/// the base.
///
/// WHY the shell does not parse the catalogue: the artefact is the contract
/// between the toolchain of the base and the base itself
/// (`docs/design/BUILD-CONTRACT.md` § 4.1). The shell reads the file and
/// hands the text over unchanged — it does not know the shape of the
/// artefact.
///
/// WHY the artefact is read from a bundle and not downloaded: a fresh
/// installation has to reach the lobby without a network (`SHELL-116`).
public enum CatalogueLoader {
    /// The name of the artefact in the bundle of the application.
    public static let artefactName = "catalogue"

    /// The extension of the artefact in the bundle of the application.
    public static let artefactExtension = "json"

    /// Opens the artefact that the application carries.
    public static func open(bridge: BridgeClient, bundle: Bundle) throws -> PhomuCatalogHandle {
        guard let url = bundle.url(forResource: artefactName, withExtension: artefactExtension) else {
            throw CatalogueError.artefactMissing
        }
        return try open(bridge: bridge, url: url)
    }

    /// Opens the artefact at a place.
    public static func open(bridge: BridgeClient, url: URL) throws -> PhomuCatalogHandle {
        let source = try String(contentsOf: url, encoding: .utf8)
        return try bridge.openCatalogue(source: source)
    }
}
