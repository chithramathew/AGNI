import SwiftUI

/// AGNI design tokens. Same values as the Android theme so the two apps read as
/// one product.
public enum AgniTheme {
    public static let ember = Color(red: 1.0, green: 0.416, blue: 0.122)
    public static let emberSoft = Color(red: 1.0, green: 0.761, blue: 0.294)
    public static let charcoal = Color(red: 0.071, green: 0.043, blue: 0.024)
    public static let charcoalRaised = Color(red: 0.114, green: 0.078, blue: 0.063)
    public static let sand = Color(red: 0.965, green: 0.937, blue: 0.906)
    public static let sage = Color(red: 0.247, green: 0.698, blue: 0.498)
    public static let alert = Color(red: 0.898, green: 0.282, blue: 0.302)
}

public struct AgniCard<Content: View>: View {
    let content: Content
    public init(@ViewBuilder content: () -> Content) { self.content = content() }

    public var body: some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

public struct RouteBadge: View {
    let label: String
    let verified: Bool

    public init(label: String, verified: Bool) {
        self.label = label
        self.verified = verified
    }

    private var tint: Color {
        guard verified else { return AgniTheme.emberSoft }
        switch label {
        case "ON-DEVICE": return AgniTheme.sage
        case "CLOUD": return AgniTheme.ember
        case "BLOCKED": return AgniTheme.alert
        default: return .secondary
        }
    }

    public var body: some View {
        Text(verified ? label : "\(label) · EST")
            .font(.system(size: 10, weight: .semibold, design: .monospaced))
            .foregroundStyle(tint)
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(tint.opacity(0.14), in: RoundedRectangle(cornerRadius: 5, style: .continuous))
    }
}

public struct ProgressBar: View {
    let value: Double
    public init(value: Double) { self.value = min(max(value, 0), 1) }

    public var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(Color(.tertiarySystemFill))
                Capsule().fill(AgniTheme.ember).frame(width: proxy.size.width * value)
            }
        }
        .frame(height: 8)
    }
}

public struct StatPill: View {
    let label: String
    let value: String
    public init(label: String, value: String) {
        self.label = label
        self.value = value
    }

    public var body: some View {
        VStack(spacing: 2) {
            Text(value).font(.title3.weight(.bold))
            Text(label).font(.caption2).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
    }
}

#if DEBUG
/// A preview model with no bootstrap: views render their empty state, which is
/// exactly what a layout review needs. Never used in a release build.
@MainActor
public enum PreviewSupport {
    public static func model() -> AppModel { AppModel() }
}
#endif
