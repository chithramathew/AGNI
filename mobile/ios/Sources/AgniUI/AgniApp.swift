import SwiftUI
import AgniCore

@main
public struct AgniApp: App {
    @StateObject private var model = AppModel()

    public init() {}

    public var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .task { await model.bootstrap() }
        }
    }
}

public struct RootView: View {
    @EnvironmentObject private var model: AppModel
    @State private var onboarded = false
    @State private var tab: Tab = .learn

    enum Tab: Hashable { case learn, practice, notes, tutor, progress }

    private var needsOnboarding: Bool {
        !Consent.canUse(.app, model.consentState) || !onboarded
    }

    public var body: some View {
        Group {
            if needsOnboarding {
                OnboardingFlow(onFinish: { onboarded = true })
            } else {
                TabView(selection: $tab) {
                    NavigationStack { DashboardView() }.tabItem { Label("Learn", systemImage: "graduationcap") }.tag(Tab.learn)
                    NavigationStack { FlashcardsView() }.tabItem { Label("Practice", systemImage: "rectangle.on.rectangle.angled") }.tag(Tab.practice)
                    NavigationStack { NotesView() }.tabItem { Label("Notes", systemImage: "square.and.pencil") }.tag(Tab.notes)
                    NavigationStack { TutorView() }.tabItem { Label("Tutor", systemImage: "sparkles") }.tag(Tab.tutor)
                    NavigationStack { ProgressScreen() }.tabItem { Label("Progress", systemImage: "chart.bar") }.tag(Tab.progress)
                }
                .safeAreaInset(edge: .top) {
                    if !model.isOnline {
                        HStack(spacing: 8) {
                            Circle().fill(AgniTheme.ember).frame(width: 7, height: 7)
                            Text("Offline — lessons, quizzes and reviews still work").font(.caption)
                            Spacer()
                            if model.pendingOps > 0 {
                                Text("\(model.pendingOps) queued").font(.caption2).foregroundStyle(.secondary)
                            }
                        }
                        .padding(.horizontal, 16).padding(.vertical, 8)
                        .background(.thinMaterial)
                    }
                }
            }
        }
        .overlay(alignment: .bottom) {
            if let toast = model.toast {
                Text(toast)
                    .font(.footnote)
                    .padding(.horizontal, 14).padding(.vertical, 10)
                    .background(.ultraThinMaterial, in: Capsule())
                    .padding(.bottom, 24)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .task(id: toast) {
                        try? await Task.sleep(nanoseconds: 2_400_000_000)
                        model.toast = nil
                    }
            }
        }
        .animation(.easeInOut(duration: 0.2), value: model.toast)
    }
}

#if DEBUG
#Preview("Root") {
    RootView().environmentObject(PreviewSupport.model())
}
#endif
