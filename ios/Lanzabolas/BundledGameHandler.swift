import UniformTypeIdentifiers
import WebKit

/// Serves the game files from the app bundle, so the game works without a connection.
/// A custom scheme is needed because WebKit refuses to load JavaScript modules from file URLs.
final class BundledGameHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "lanzabolas"
    static let startURL = URL(string: "\(scheme)://game/index.html")!

    private let root = Bundle.main.bundleURL.appendingPathComponent("game", isDirectory: true).standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let headers = [
            "Content-Type": Self.contentType(for: file),
            "Content-Length": String(data.count),
        ]
        guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.cannotParseResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    /// Files are answered synchronously, so there is never pending work to cancel.
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private static func contentType(for file: URL) -> String {
        switch file.pathExtension {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        default: return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
