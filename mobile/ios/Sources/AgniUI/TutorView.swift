import SwiftUI
import AgniCore

public struct TutorView: View {
    @EnvironmentObject private var model: AppModel
    @State private var input = ""

    public var body: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Tutor").font(.title2.weight(.bold))
                    Spacer()
                    Button("New chat") { model.newTutorSession() }
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(AiMode.allCases, id: \.self) { mode in
                            Button(mode.title) { model.tutorMode = mode }
                                .font(.caption2)
                                .padding(.horizontal, 10).padding(.vertical, 6)
                                .background(modeBackground(mode),
                                            in: Capsule())
                        }
                    }
                }
                Text(model.tutorMode.explanation + (model.isOnline ? "" : " · offline right now"))
                    .font(.caption2).foregroundStyle(.secondary)
                if !model.consentState.isGranted(.cloudAI) {
                    Text("Cloud AI is off, so answers come from this device or your offline library.")
                        .font(.caption2).foregroundStyle(AgniTheme.emberSoft)
                }
            }
            .padding(16)

            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 10) {
                        if model.tutorMessages.isEmpty {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("Ask anything from your courses").font(.headline)
                                Text("Try: \"Explain photosynthesis like I am new to biology\".")
                                    .font(.subheadline).foregroundStyle(.secondary)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.top, 20)
                        }

                        ForEach(model.tutorMessages) { message in
                            let isUser = message.role == "user"
                            VStack(alignment: isUser ? .trailing : .leading, spacing: 4) {
                                Text(message.content)
                                    .padding(12)
                                    .background(isUser
                                                ? AgniTheme.ember.opacity(0.14)
                                                : Color(.secondarySystemBackground),
                                                in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                                if !isUser {
                                    HStack(spacing: 6) {
                                        RouteBadge(label: message.badge, verified: message.verified)
                                        Text(message.model).font(.caption2).foregroundStyle(.secondary)
                                    }
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: isUser ? .trailing : .leading)
                            .id(message.id)
                        }

                        if model.busy {
                            HStack(spacing: 8) {
                                ProgressView().controlSize(.small)
                                Text("Thinking…").font(.caption)
                                Spacer()
                            }
                        }
                    }
                    .padding(16)
                }
                .onChange(of: model.tutorMessages.count) { _, _ in
                    if let last = model.tutorMessages.last {
                        withAnimation { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }

            HStack(spacing: 8) {
                TextField("Ask a question…", text: $input, axis: .vertical)
                    .textFieldStyle(.roundedBorder)
                    .lineLimit(1...4)
                Button("Send") {
                    let prompt = input
                    input = ""
                    model.askTutor(prompt)
                }
                .buttonStyle(.borderedProminent)
                .disabled(input.trimmingCharacters(in: .whitespaces).isEmpty || model.busy)
            }
            .padding(16)
        }
        .navigationTitle("Tutor")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func modeBackground(_ mode: AiMode) -> Color {
        model.tutorMode == mode ? AgniTheme.ember.opacity(0.18) : Color(.secondarySystemBackground)
    }
}

#if DEBUG
#Preview("Tutor") {
    NavigationStack { TutorView() }.environmentObject(PreviewSupport.model())
}
#endif
