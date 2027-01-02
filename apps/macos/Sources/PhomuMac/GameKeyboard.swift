import Foundation
import SwiftUI
import PhomuShell

/// The keys of the desktop shell.
///
/// WHY the desktop shell has its own keys: the desktop is operated with a
/// keyboard, and every action of the journey has to be reachable without a
/// mouse.
public enum GameKey: Equatable, Sendable {
    /// Draws the next card.
    case draw

    /// Answers the question with the option at an index.
    case answer(Int)

    /// Reveals the answer of the round.
    case reveal

    /// Starts the next round.
    case nextRound

    /// The key of the keyboard that carries the action.
    ///
    /// WHY the digits: the options of a round are picked with the number
    /// keys — the first option with `1`, the second with `2`.
    public var keyEquivalent: KeyEquivalent {
        switch self {
        case .draw:
            return KeyEquivalent("d")
        case let .answer(index):
            return KeyEquivalent(Character("\(index + 1)"))
        case .reveal:
            return KeyEquivalent("r")
        case .nextRound:
            return KeyEquivalent("n")
        }
    }

    /// The key of the keyboard that carries the answer of the option at an
    /// index — the digits from `1` to `9`.
    public static func answerKey(at index: Int) -> GameKey {
        .answer(index)
    }
}

/// The keyboard of the desktop shell.
///
/// WHY the actions live outside the view: the map of the keys is a promise
/// of the shell, and it has to be testable without a window.
public enum GameKeyboard {
    /// The keys of the journey — the keys the shell listens to.
    public static var keys: [GameKey] {
        [.draw] + (0..<9).map { GameKey.answerKey(at: $0) } + [.reveal, .nextRound]
    }

    /// Runs the action of a key.
    ///
    /// - Parameters:
    ///   - key: the key that was pressed.
    ///   - controller: the controller of the game.
    /// - Returns: whether the key was handled.
    @discardableResult
    @MainActor
    public static func handle(_ key: GameKey, controller: GameController) -> Bool {
        switch key {
        case .draw:
            guard controller.state.phase == .drawing else { return false }
            controller.draw()
            return true

        case let .answer(index):
            guard controller.state.phase == .question else { return false }
            guard let answer = ModeAnswers.answer(
                mode: controller.state.mode,
                optionIndex: index,
                options: controller.state.options
            ) else { return false }
            controller.answer(answer.wire())
            return true

        case .reveal:
            guard controller.state.phase == .question else { return false }
            controller.reveal()
            return true

        case .nextRound:
            guard controller.state.phase == .reveal else { return false }
            controller.nextRound()
            return true
        }
    }
}

/// The view that listens to the keys of the desktop shell.
public struct GameKeyboardHandler: ViewModifier {
    private let controller: GameController

    public init(controller: GameController) {
        self.controller = controller
    }

    public func body(content: Content) -> some View {
        content
            .onKeyPress(KeyEquivalent("d")) {
                GameKeyboard.handle(.draw, controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("r")) {
                GameKeyboard.handle(.reveal, controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("n")) {
                GameKeyboard.handle(.nextRound, controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("1")) {
                GameKeyboard.handle(.answer(0), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("2")) {
                GameKeyboard.handle(.answer(1), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("3")) {
                GameKeyboard.handle(.answer(2), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("4")) {
                GameKeyboard.handle(.answer(3), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("5")) {
                GameKeyboard.handle(.answer(4), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("6")) {
                GameKeyboard.handle(.answer(5), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("7")) {
                GameKeyboard.handle(.answer(6), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("8")) {
                GameKeyboard.handle(.answer(7), controller: controller) ? .handled : .ignored
            }
            .onKeyPress(KeyEquivalent("9")) {
                GameKeyboard.handle(.answer(8), controller: controller) ? .handled : .ignored
            }
    }
}

extension View {
    /// Makes the view listen to the keys of the desktop shell.
    public func gameKeyboard(_ controller: GameController) -> some View {
        modifier(GameKeyboardHandler(controller: controller))
    }
}
