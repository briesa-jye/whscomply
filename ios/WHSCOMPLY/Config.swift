import Foundation

enum Config {
    /// The live WHSCOMPLY site. When whscomply.com is pointed at it, change this line
    /// and the matching entry under WKAppBoundDomains in Info.plist.
    static let origin = URL(string: "https://whscomply-six.vercel.app")!

    static let start = "/dashboard"

    /// Marketing and sign-up pages. The app sends these to the dashboard: App Store rules
    /// do not allow selling subscriptions inside an app without Apple's in-app purchase.
    static let blockedPaths = ["/", "/pricing", "/signup", "/solutions", "/about", "/resources", "/states", "/demo"]

    static func url(_ path: String) -> URL {
        URL(string: path, relativeTo: origin)!.absoluteURL
    }

    static func isBlocked(_ path: String) -> Bool {
        blockedPaths.contains { path == $0 || ($0 != "/" && path.hasPrefix($0 + "/")) }
    }
}
