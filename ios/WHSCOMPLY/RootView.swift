import SwiftUI

struct RootView: View {
    @StateObject private var model = AppModel.shared
    @Environment(\.scenePhase) private var phase
    // The Face ID prompt also makes the app inactive, so only a real trip to the
    // background asks again. Otherwise pressing Cancel would bring the prompt straight back.
    @State private var wasAway = false

    var body: some View {
        ZStack {
            Color(.systemBackground).ignoresSafeArea()

            WebView(model: model)

            if model.loading && !model.offline {
                ProgressView()
                    .controlSize(.large)
            }

            if model.offline {
                OfflineView()
            }

            // Covers the records when locked, and in the app switcher.
            if model.locked || (phase != .active && UserDefaults.standard.bool(forKey: "requireUnlock")) {
                LockView(model: model)
            }
        }
        .onChange(of: phase) { _, new in
            if new == .background {
                wasAway = true
                model.lockIfRequired()
            }
            if new == .active && wasAway {
                wasAway = false
                Task { await model.unlock() }
            }
        }
        .task { await model.unlock() }
    }
}

private struct OfflineView: View {
    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "wifi.slash")
                .font(.system(size: 44))
                .foregroundStyle(.secondary)
            Text("No connection")
                .font(.title2.bold())
            Text("WHSCOMPLY could not be reached. Records already saved on this phone are safe.")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
            Button("Try again") {
                NotificationCenter.default.post(name: .retryLoad, object: nil)
            }
            .buttonStyle(.borderedProminent)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
    }
}

private struct LockView: View {
    let model: AppModel

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "lock.fill")
                .font(.system(size: 44))
            Text("WHSCOMPLY is locked")
                .font(.title3.bold())
            Button("Unlock") {
                Task { await model.unlock() }
            }
            .buttonStyle(.borderedProminent)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
        .ignoresSafeArea()
    }
}

extension Notification.Name {
    static let retryLoad = Notification.Name("retryLoad")
}
