import SafariServices
import SwiftUI
import UIKit
import WebKit

struct WebView: UIViewRepresentable {
    @ObservedObject var model: AppModel

    func makeCoordinator() -> WebCoordinator { WebCoordinator(model: model) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        // Turns on the site's service worker, which keeps pages usable on poor signal.
        config.limitsNavigationsToAppBoundDomains = true
        config.applicationNameForUserAgent = "WHSCOMPLYiOS/1.0"

        let content = config.userContentController
        content.addUserScript(WKUserScript(source: Bridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "app")

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .systemBackground

        let refresh = UIRefreshControl()
        refresh.addTarget(context.coordinator, action: #selector(WebCoordinator.pulledToRefresh), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        context.coordinator.webView = webView
        context.coordinator.load(model.pendingPath ?? Config.start)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        if let path = model.pendingPath {
            DispatchQueue.main.async {
                guard model.pendingPath != nil else { return }
                model.pendingPath = nil
                context.coordinator.load(path)
            }
        }
    }
}

@MainActor
final class WebCoordinator: NSObject {
    let model: AppModel
    weak var webView: WKWebView?
    private var downloads: [ObjectIdentifier: URL] = [:]
    private var observer: NSObjectProtocol?

    init(model: AppModel) {
        self.model = model
        super.init()
        observer = NotificationCenter.default.addObserver(forName: .retryLoad, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.retry() }
        }
    }

    func load(_ path: String) {
        webView?.load(URLRequest(url: Config.url(path)))
    }

    private func retry() {
        model.offline = false
        model.loading = true
        if let url = webView?.url { webView?.load(URLRequest(url: url)) } else { load(Config.start) }
    }

    @objc func pulledToRefresh() {
        webView?.reload()
    }

    private func finished() {
        model.loading = false
        webView?.scrollView.refreshControl?.endRefreshing()
    }

    private var presenter: UIViewController? {
        var top = webView?.window?.rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }

    private func printPage() {
        guard let webView else { return }
        let printer = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = webView.title ?? "WHSCOMPLY"
        info.outputType = .general
        printer.printInfo = info
        printer.printFormatter = webView.viewPrintFormatter()
        printer.present(animated: true)
    }

    /// Prints HTML the site built, such as a report, instead of the page on screen.
    private func printHtml(_ html: String) {
        let printer = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = "WHSCOMPLY report"
        info.outputType = .general
        printer.printInfo = info
        let formatter = UIMarkupTextPrintFormatter(markupText: html)
        formatter.perPageContentInsets = UIEdgeInsets(top: 36, left: 36, bottom: 36, right: 36)
        printer.printFormatter = formatter
        printer.present(animated: true)
    }

    private func share(_ file: URL) {
        guard let presenter, let webView else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        // iPad shows the share sheet as a popover, which needs somewhere to point.
        sheet.popoverPresentationController?.sourceView = webView
        sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
        presenter.present(sheet, animated: true)
    }

    private func askAIConsent() async -> Bool {
        if UserDefaults.standard.bool(forKey: "aiConsent") { return true }
        guard let presenter else { return false }
        return await withCheckedContinuation { answer in
            let alert = UIAlertController(
                title: "Use AI features?",
                message: "What you type or attach, and the site records needed to answer, are sent to Anthropic (the maker of Claude) to write the reply. Do not include information you are not allowed to share.",
                preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Don't allow", style: .cancel) { _ in answer.resume(returning: false) })
            alert.addAction(UIAlertAction(title: "Allow", style: .default) { _ in
                UserDefaults.standard.set(true, forKey: "aiConsent")
                answer.resume(returning: true)
            })
            presenter.present(alert, animated: true)
        }
    }
}

// MARK: - Messages from the page

extension WebCoordinator: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.securityOrigin.host == Config.origin.host,
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return (nil, "Not allowed") }
        switch type {
        case "print":
            printPage()
            return (true, nil)
        case "printHtml":
            if let html = body["html"] as? String, html.count < 2_000_000 { printHtml(html) }
            return (true, nil)
        case "aiConsent":
            return (await askAIConsent(), nil)
        default:
            return (nil, "Unknown message")
        }
    }
}

// MARK: - Navigation and downloads

extension WebCoordinator: WKNavigationDelegate, WKDownloadDelegate {
    func webView(_ webView: WKWebView,
                 decidePolicyFor action: WKNavigationAction,
                 preferences: WKWebpagePreferences) async -> (WKNavigationActionPolicy, WKWebpagePreferences) {
        if action.shouldPerformDownload { return (.download, preferences) }
        guard let url = action.request.url else { return (.cancel, preferences) }
        if action.targetFrame?.isMainFrame == false { return (.allow, preferences) }

        switch url.scheme {
        case "blob", "data", "about":
            return (.allow, preferences)
        case "http", "https":
            if url.host == Config.origin.host {
                if Config.isBlocked(url.path.isEmpty ? "/" : url.path) {
                    load(Config.start)
                    return (.cancel, preferences)
                }
                return (.allow, preferences)
            }
            presenter?.present(SFSafariViewController(url: url), animated: true)
            return (.cancel, preferences)
        default:
            // mailto:, tel: and the like open in their own apps.
            await UIApplication.shared.open(url)
            return (.cancel, preferences)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        response.canShowMIMEType ? .allow : .download
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        model.offline = false
        finished()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    private func failed(_ error: Error) {
        finished()
        // Cancelled loads and downloads are not a lost connection.
        if (error as NSError).domain == NSURLErrorDomain, (error as NSError).code != NSURLErrorCancelled {
            model.offline = true
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload,
                  decideDestinationUsing response: URLResponse,
                  suggestedFilename: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent((suggestedFilename as NSString).lastPathComponent)
        downloads[ObjectIdentifier(download)] = file
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let file = downloads.removeValue(forKey: ObjectIdentifier(download)) { share(file) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: ObjectIdentifier(download))
    }
}

// MARK: - Pop-ups. Without these, the site's "Delete?" questions would silently answer no.

extension WebCoordinator: WKUIDelegate {
    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Links that ask for a new tab open here, and then follow the rules above.
        webView.load(action.request)
        return nil
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async {
        guard let presenter else { return }
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume() })
            presenter.present(alert, animated: true)
        }
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        guard let presenter else { return false }
        return await withCheckedContinuation { answer in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in answer.resume(returning: false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in answer.resume(returning: true) })
            presenter.present(alert, animated: true)
        }
    }
}
