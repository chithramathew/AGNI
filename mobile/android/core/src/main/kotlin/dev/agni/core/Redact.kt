package dev.agni.core

/** Deterministic redaction (docs/ALGORITHMS.md §A6). */
public object Redact {
    public class Rule(public val token: String, public val regex: Regex)

    public val RULES: List<Rule> = listOf(
        Rule("[EMAIL]", Regex("[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}")),
        Rule(
            "[SECRET]",
            Regex("\\b(?:sk-[A-Za-z0-9_\\-]{8,}|AIza[0-9A-Za-z_\\-]{20,}|ghp_[A-Za-z0-9]{20,}|" +
                "eyJ[A-Za-z0-9._\\-]{20,}|Bearer\\s+[A-Za-z0-9._\\-]{10,})\\b"),
        ),
        Rule("[CARD]", Regex("\\b\\d(?:[ -]?\\d){12,18}\\b")),
        Rule("[AADHAAR]", Regex("\\b\\d{4}\\s?\\d{4}\\s?\\d{4}\\b")),
        Rule("[PAN]", Regex("\\b[A-Z]{5}\\d{4}[A-Z]\\b")),
        Rule("[PHONE]", Regex("\\b(?:\\+\\d{1,3}[ -]?)?(?:\\d{10}|\\d{5}[ -]\\d{5})\\b")),
        Rule("[IP]", Regex("\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b|\\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\\b")),
        Rule("[URL]", Regex("https?://[^\\s<>\"']+")),
    )

    public val TOKENS: List<String> = RULES.map { it.token }

    public fun redact(text: String, keepUrls: Boolean = false): String {
        var out = text
        for (rule in RULES) {
            if (rule.token == "[URL]" && keepUrls) continue
            out = rule.regex.replace(out, rule.token)
        }
        return out
    }

    /** True when nothing sensitive remains — used as a pre-flight gate before a cloud call. */
    public fun isClean(text: String): Boolean = redact(text) == text
}
