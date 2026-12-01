import SwiftUI
import AgniCore
import AgniKit

public struct OnboardingFlow: View {
    @EnvironmentObject private var model: AppModel
    let onFinish: () -> Void
    @State private var step = 0

    public var body: some View {
        NavigationStack {
            if step == 0 {
                ConsentView(onContinue: { step = 1 })
            } else {
                AuthView(onSkip: onFinish, onDone: onFinish)
            }
        }
    }
}

struct ConsentView: View {
    @EnvironmentObject private var model: AppModel
    let onContinue: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text("AGNI").font(.largeTitle.weight(.bold))
                Text("Open source learning intelligence. Learn and revise offline — the AI is optional.")
                    .foregroundStyle(.secondary)

                AgniCard {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Your data, your call").font(.headline)
                        Text("Nothing optional is switched on until you switch it on. You can change or withdraw any of this later, and withdrawal takes effect immediately.")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                }

                ForEach(ConsentPurpose.allCases, id: \.self) { purpose in
                    PurposeToggle(purpose: purpose)
                }

                Button(action: onContinue) {
                    Text("Continue with these choices").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)

                Button("Turn everything on") {
                    model.grantEverything()
                    onContinue()
                }
                .frame(maxWidth: .infinity)

                Text("Policy version \(AgniRepositoryConstants.policyVersion) · Full text at agni.dev/privacy. You can export or delete everything at any time.")
                    .font(.caption2).foregroundStyle(.secondary)
            }
            .padding(20)
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct PurposeToggle: View {
    @EnvironmentObject private var model: AppModel
    let purpose: ConsentPurpose

    private var title: String {
        switch purpose {
        case .coreLocal: return "On-device learning (required)"
        case .cloudAI: return "Cloud AI"
        case .analytics: return "Usage analytics"
        case .crash: return "Crash reports"
        case .personalisation: return "Personalised practice"
        }
    }

    private var detail: String {
        switch purpose {
        case .coreLocal: return "Lessons, quizzes, flashcards and notes are stored on this device. AGNI cannot run without this."
        case .cloudAI: return "Sends your question (personal details removed first) to Gemini to answer."
        case .analytics: return "Anonymous feature counts. No content, no identifiers."
        case .crash: return "A stack trace when the app fails. Off by default."
        case .personalisation: return "Uses progress and AI to choose what to practise next. Requires Cloud AI."
        }
    }

    var body: some View {
        AgniCard {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.subheadline.weight(.semibold))
                    Text(detail).font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                if purpose == .coreLocal {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(AgniTheme.sage)
                } else {
                    Toggle("", isOn: Binding(
                        get: { model.consentState.isGranted(purpose) },
                        set: { model.setPurpose(purpose, granted: $0) }
                    ))
                    .labelsHidden()
                }
            }
        }
    }
}

struct AuthView: View {
    @EnvironmentObject private var model: AppModel
    let onSkip: () -> Void
    let onDone: () -> Void

    @State private var email = ""
    @State private var password = ""
    @State private var name = ""
    @State private var isNew = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("Sign in to sync").font(.title2.weight(.semibold))
                Text("An account is only needed for multi-device sync. Everything else works without one.")
                    .font(.subheadline).foregroundStyle(.secondary)

                if isNew {
                    TextField("Display name", text: $name).textFieldStyle(.roundedBorder)
                }
                TextField("Email", text: $email)
                    .textFieldStyle(.roundedBorder)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                SecureField("Password", text: $password).textFieldStyle(.roundedBorder)

                Button {
                    model.signIn(email: email, password: password, isNew: isNew, name: name)
                    onDone()
                } label: {
                    if model.busy { ProgressView() } else { Text(isNew ? "Create account" : "Sign in") }
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .disabled(email.isEmpty || password.count < 6)

                Button("Create an account instead") { isNew.toggle() }
                Button("Continue without an account") {
                    model.continueOffline()
                    onDone()
                }
                Button("Skip — stay fully offline", action: onSkip)
            }
            .padding(20)
        }
    }
}

#if DEBUG
#Preview("Consent") {
    ConsentView(onContinue: {}).environmentObject(PreviewSupport.model())
}

#Preview("Auth") {
    AuthView(onSkip: {}, onDone: {}).environmentObject(PreviewSupport.model())
}
#endif
