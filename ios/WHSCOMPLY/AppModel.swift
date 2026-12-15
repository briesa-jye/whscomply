import LocalAuthentication
import SwiftUI
import UIKit

/// State shared between the SwiftUI screens and the web view.
@MainActor
final class AppModel: ObservableObject {
    static let shared = AppModel()

    @Published var loading = true
    @Published var offline = false
    @Published var locked = UserDefaults.standard.bool(forKey: "requireUnlock")

    /// A page waiting to be opened, from a Home Screen quick action.
    @Published var pendingPath: String?

    private var unlocking = false

    func open(shortcut: UIApplicationShortcutItem) {
        if let path = shortcut.userInfo?["path"] as? String { pendingPath = path }
    }

    func lockIfRequired() {
        if UserDefaults.standard.bool(forKey: "requireUnlock") { locked = true }
    }

    func unlock() async {
        guard locked, !unlocking else { return }
        unlocking = true
        defer { unlocking = false }
        let context = LAContext()
        // A phone with no passcode cannot verify anyone, so it is not locked out.
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else {
            locked = false
            return
        }
        if (try? await context.evaluatePolicy(.deviceOwnerAuthentication,
                                              localizedReason: "Unlock your site records")) == true {
            locked = false
        }
    }
}
