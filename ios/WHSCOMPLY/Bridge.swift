import Foundation

/// The script added to every WHSCOMPLY page so that printing, exports and AI consent
/// work the way they should on a phone.
enum Bridge {
    static var script: String {
        let blocked = String(data: try! JSONSerialization.data(withJSONObject: Config.blockedPaths), encoding: .utf8)!
        return """
        (() => {
          const native = (body) => window.webkit.messageHandlers.app.postMessage(body);

          // Already installed, so the site hides its "Add to Home Screen" prompts.
          Object.defineProperty(navigator, "standalone", { get: () => true });

          window.print = () => { native({ type: "print" }); };
          // Reports print from their own clean page: the site hands the page's HTML over to be printed.
          window.printHtml = (html) => { native({ type: "printHtml", html }); };

          // Exports revoke their link at once; give the download time to start.
          const revoke = URL.revokeObjectURL.bind(URL);
          URL.revokeObjectURL = (u) => { setTimeout(() => revoke(u), 60000); };

          // Nothing goes to the AI provider until the person has agreed.
          const send = window.fetch.bind(window);
          window.fetch = async (input, init) => {
            const url = new URL(typeof input === "string" ? input : input.url || String(input), location.href);
            if ((url.pathname.startsWith("/api/ai") || url.pathname === "/api/briefing") && !(await native({ type: "aiConsent" }))) {
              return new Response(JSON.stringify({ error: "ai_off", message: "AI features are off until you allow them." }),
                { status: 403, headers: { "Content-Type": "application/json" } });
            }
            return send(input, init);
          };

          // No selling inside the app: hide sign-up and pricing links, and the Billing tab.
          const style = document.createElement("style");
          style.textContent = 'a[href^="/pricing"],a[href^="/signup"]{display:none!important}';
          const blocked = \(blocked);
          const isBlocked = (p) => blocked.some((b) => p === b || (b !== "/" && p.startsWith(b + "/")));
          const tidy = () => {
            if (!style.isConnected) document.head?.appendChild(style);
            if (isBlocked(location.pathname)) { location.replace("\(Config.start)"); return; }
            // a link straight to the Billing tab would skip the hiding below
            if (location.pathname === "/dashboard/settings" && new URLSearchParams(location.search).get("tab") === "billing") {
              location.replace("/dashboard/settings"); return;
            }
            if (location.pathname === "/dashboard/settings") {
              for (const b of document.querySelectorAll("button")) {
                if (b.textContent.trim() === "Billing") b.style.display = "none";
              }
            }
          };
          new MutationObserver(tidy).observe(document, { childList: true, subtree: true });
          document.addEventListener("DOMContentLoaded", tidy);
        })();
        """
    }
}
