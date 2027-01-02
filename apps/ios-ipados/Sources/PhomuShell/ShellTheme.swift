import SwiftUI

/// A theme of the product — one of the four themes of `UI-001`.
///
/// WHY the tokens come from the projection: the four themes and their
/// colours belong to the product, and every shell renders the same themes
/// (`SHELL-109`). The shell reads a generated projection of the tokens.
public struct ShellTheme: Identifiable, Equatable, Sendable {
    /// The identifier of the theme.
    public let name: String

    /// The accent colour of the theme.
    public let accent: Color

    /// The key of the name of the theme in the translation.
    public let labelKey: String

    public var id: String { name }

    public init(name: String, accent: Color, labelKey: String) {
        self.name = name
        self.accent = accent
        self.labelKey = labelKey
    }
}

/// The themes of the product.
public enum ShellThemes {
    /// Every theme, in the order of the product.
    public static var all: [ShellTheme] {
        GeneratedThemeTokens.themeNames.map { name in
            ShellTheme(
                name: name,
                accent: Color(hex: GeneratedThemeTokens.accentColors[name] ?? "#ff6b35"),
                labelKey: GeneratedThemeTokens.labelKeys[name] ?? "themes.\(name)"
            )
        }
    }

    /// The theme the product starts with.
    public static var fallback: ShellTheme {
        all.first { $0.name == GeneratedThemeTokens.fallbackTheme } ?? all[0]
    }

    /// The theme with a name.
    public static func theme(named name: String) -> ShellTheme {
        all.first { $0.name == name } ?? fallback
    }
}

extension Color {
    /// The colour of a hexadecimal value such as `#ff6b35`.
    ///
    /// WHY the helper exists: the tokens of the product are hexadecimal
    /// values, and the shell has to turn them into colours.
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        let value = UInt64(cleaned, radix: 16) ?? 0
        let red = Double((value >> 16) & 0xFF) / 255
        let green = Double((value >> 8) & 0xFF) / 255
        let blue = Double(value & 0xFF) / 255
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: 1)
    }
}
