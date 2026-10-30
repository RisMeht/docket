import WebKit

/// What the app adds to Docket's pages, and what it can ask them to do.
enum Bridge {
    static let handlerName = "docket"

    /// Runs before any of Docket's own scripts. It marks the page as the
    /// app (`<html data-native="mac|ios">`, `window.DocketNative`), counts it
    /// as installed so no "get the app" cards show, and turns the web badge
    /// into the Dock or Home Screen badge.
    static var userScript: WKUserScript {
        let source = """
        (() => {
          if (location.origin !== \(json(DocketSite.origin))) return;
          const platform = \(json(DocketSite.platform));
          const post = (message) => { try { window.webkit.messageHandlers.\(handlerName).postMessage(message); } catch (e) {} };
          const mark = () => { const el = document.documentElement; if (!el) return false; el.dataset.native = platform; return true; };
          if (!mark()) { const watch = new MutationObserver(() => { if (mark()) watch.disconnect(); }); watch.observe(document, { childList: true }); }
          try { Object.defineProperty(navigator, "standalone", { value: true, configurable: true }); } catch (e) {}
          navigator.setAppBadge = (n) => { post({ type: "badge", count: Math.max(0, Math.floor(Number(n) || 0)) }); return Promise.resolve(); };
          navigator.clearAppBadge = () => { post({ type: "badge", count: 0 }); return Promise.resolve(); };
          window.DocketNative = Object.freeze({
            platform,
            version: \(json(DocketSite.version)),
            connectCanvas: (host) => post({ type: "connectCanvas", host: String(host || "") }),
          });
        })();
        """
        return WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    /// Opens a piece of Docket's UI (the New task window, Search, the
    /// assistant) through the page's own UI bus.
    static func openUi(_ target: String) -> String {
        "window.dispatchEvent(new CustomEvent('docket:ui', { detail: \(json(target)) }));"
    }

    /// Goes to a Docket page without reloading the app when the page can
    /// route itself, and with a normal page load when it can't.
    static func navigate(_ path: String) -> String {
        "(typeof window.__docketNavigate === 'function') ? window.__docketNavigate(\(json(path))) : location.assign(\(json(path)));"
    }

    static func json(_ value: String) -> String {
        let data = try? JSONSerialization.data(withJSONObject: [value], options: [.fragmentsAllowed])
        let array = data.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        return String(array.dropFirst().dropLast())
    }
}

/// WKUserContentController keeps its handlers alive; this keeps the
/// browser from being kept alive with it.
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
