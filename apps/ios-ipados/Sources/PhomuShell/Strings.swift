import Foundation

/// The languages of the shell.
public enum ShellLanguage: String, CaseIterable, Sendable {
    case german = "de"
    case english = "en"
}

/// The texts of the shell.
///
/// WHAT: the resolver that turns a key of the key space into a text in the
/// language the player chose.
///
/// WHY the shell resolves the keys itself: the base supplies the *keys* and
/// the shell supplies the *texts*. The keys arrive from three places — the
/// screens of the shell, the failures of the base and the labels of the
/// modes — and all three are resolved here.
///
/// WHY the table is a generated projection: the product has one
/// translation (`src/i18n/locales/de.json` and `en.json`). The generator
/// `apps/ios-ipados/scripts/generate-strings.mjs` writes the flattened key
/// space of both languages into the resource bundle of the shell, and the
/// generator refuses to run when the two languages do not carry the same
/// key set.
///
/// EXAMPLE: `strings.text("game.header.round", ["round": "3"])` returns
/// "Runde 3" in German.
public struct Strings: Sendable {
    /// The language of the texts.
    public let language: ShellLanguage

    private let table: [String: String]

    /// The texts of a language.
    ///
    /// - Parameters:
    ///   - language: the language the player chose.
    ///   - bundle: the bundle that carries the generated table — the bundle
    ///     of the shell when nothing else is named.
    public init(language: ShellLanguage = .german, bundle: Bundle? = nil) {
        self.language = language
        self.table = Strings.load(language: language, bundle: bundle ?? Bundle.module)
    }

    /// The text of a key.
    ///
    /// WHY the key as the fallback: a key that the translation does not
    /// carry is a defect of the translation, and the key itself names it
    /// better than an empty screen does.
    public func text(_ key: String) -> String {
        table[key] ?? key
    }

    /// The text of a key with its placeholders filled.
    public func text(_ key: String, _ arguments: [String: String]) -> String {
        var result = text(key)
        for (name, value) in arguments {
            result = result.replacingOccurrences(of: "{{\(name)}}", with: value)
        }
        return result
    }

    /// The text of a key in the plural form that a number selects.
    ///
    /// WHY the suffix: the product names the plural forms `_one` and
    /// `_other` — the same names the web shell uses.
    public func plural(_ key: String, count: Int, _ arguments: [String: String] = [:]) -> String {
        let suffix = count == 1 ? "_one" : "_other"
        let name = table[key + suffix] != nil ? key + suffix : key
        var all = arguments
        all["count"] = String(count)
        return text(name, all)
    }

    /// Reads the generated table out of the bundle.
    private static func load(language: ShellLanguage, bundle: Bundle) -> [String: String] {
        guard let url = bundle.url(forResource: "strings", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let document = try? JSONDecoder().decode([String: [String: String]].self, from: data)
        else {
            return [:]
        }
        return document[language.rawValue] ?? [:]
    }
}
