import SwiftUI
import WebKit

/// Full-screen view that runs the 3D game bundled in the `game` folder.
struct GameView: UIViewRepresentable {
    func makeCoordinator() -> GameCoordinator {
        GameCoordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundledGameHandler(), forURLScheme: BundledGameHandler.scheme)
        configuration.userContentController.add(context.coordinator, name: "haptics")
        configuration.mediaTypesRequiringUserActionForPlayback = []

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        #endif
        webView.load(URLRequest(url: BundledGameHandler.startURL))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}
}

/// Plays the vibrations requested by the game and recovers it if iOS reclaims its memory.
final class GameCoordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let notification = UINotificationFeedbackGenerator()

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.body as? String {
        case "light": light.impactOccurred()
        case "medium": medium.impactOccurred()
        case "heavy": heavy.impactOccurred()
        case "success": notification.notificationOccurred(.success)
        case "failure": notification.notificationOccurred(.error)
        default: break
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: BundledGameHandler.startURL))
    }
}
