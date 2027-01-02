import Foundation

enum Config {
    /// The live WHSCOMPLY site. If the address changes, change this line and the matching
    /// entry under WKAppBoundDomains in Info.plist.
    static let origin = URL(string: "https://www.whscomply.com.au")!

    static let start = "/dashboard"

    /// Marketing and sign-up pages. The app sends these to the dashboard: App Store rules
    /// do not allow selling subscriptions inside an app without Apple's in-app purchase.
    static let blockedPaths = ["/", "/pricing", "/signup", "/solutions", "/about", "/resources", "/states", "/demo", "/enterprise"]

    static func url(_ path: String) -> URL {
        URL(string: path, relativeTo: origin)!.absoluteURL
    }

    static func isBlocked(_ path: String) -> Bool {
        blockedPaths.contains { path == $0 || ($0 != "/" && path.hasPrefix($0 + "/")) }
    }
}
