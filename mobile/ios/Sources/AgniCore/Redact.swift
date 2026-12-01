import Foundation

/// Deterministic redaction (docs/ALGORITHMS.md §A6). Same order and same
/// patterns as the Kotlin and JS ports, so a prompt is redacted identically no
/// matter which platform produced it.
public enum Redact {
    public struct Rule: Sendable {
        public let token: String
        public let pattern: String
    }

    public static let rules: [Rule] = [
        Rule(token: "[EMAIL]", pattern: "[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}"),
        Rule(token: "[SECRET]", pattern: "\\b(?:sk-[A-Za-z0-9_\\-]{8,}|AIza[0-9A-Za-z_\\-]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9._\\-]{20,}|Bearer\\s+[A-Za-z0-9._\\-]{10,})\\b"),
        Rule(token: "[CARD]", pattern: "\\b\\d(?:[ -]?\\d){12,18}\\b"),
        Rule(token: "[AADHAAR]", pattern: "\\b\\d{4}\\s?\\d{4}\\s?\\d{4}\\b"),
        Rule(token: "[PAN]", pattern: "\\b[A-Z]{5}\\d{4}[A-Z]\\b"),
        Rule(token: "[PHONE]", pattern: "\\b(?:\\+\\d{1,3}[ -]?)?(?:\\d{10}|\\d{5}[ -]\\d{5})\\b"),
        Rule(token: "[IP]", pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b|\\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\\b"),
        Rule(token: "[URL]", pattern: "https?://[^\\s<>\"']+"),
    ]

    public static var tokens: [String] { rules.map(\.token) }

    public static func redact(_ text: String, keepUrls: Bool = false) -> String {
        var out = text
        for rule in rules {
            if rule.token == "[URL]" && keepUrls { continue }
            guard let regex = try? NSRegularExpression(pattern: rule.pattern) else { continue }
            let range = NSRange(out.startIndex..<out.endIndex, in: out)
            out = regex.stringByReplacingMatches(in: out, range: range, withTemplate: rule.token)
        }
        return out
    }

    /// Pre-flight gate: nothing leaves the device unless this is true.
    public static func isClean(_ text: String) -> Bool { redact(text) == text }
}
