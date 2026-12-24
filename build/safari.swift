// Test only: loads the game in Safari's engine (WebKit) in a window nobody sees, runs scripts, saves pictures.
// swift build/safari.swift <url> <w> <h> <ua: mac|phone> <out.png> "<js>" [<out.png> "<js>" ...]   "click:<selector>" in place of a script is a real click
// new tabs are allowed only from a click, as in Safari, and never load. The clipboard is a private one: yours is left alone
import Cocoa
import WebKit
let real = NSPasteboard.general, had = real.changeCount, own = NSPasteboard.Name("liquid-cat-test")
extension NSPasteboard { @objc class func ownNamed(_ n: NSPasteboard.Name) -> NSPasteboard { ownNamed(n == .general ? own : n) }; @objc class func ownGeneral() -> NSPasteboard { NSPasteboard(name: own) } }
for (x, y) in [("pasteboardWithName:", #selector(NSPasteboard.ownNamed(_:))), ("generalPasteboard", #selector(NSPasteboard.ownGeneral))] { method_exchangeImplementations(class_getClassMethod(NSPasteboard.self, NSSelectorFromString(x))!, class_getClassMethod(NSPasteboard.self, y)!) }
guard NSPasteboard.general.name == own, NSPasteboard(name: .general).name == own else { print("no private clipboard: stopping"); exit(4) }
let a = CommandLine.arguments, W = Double(a[2])!, H = Double(a[3])!, app = NSApplication.shared
app.setActivationPolicy(.accessory)
class Tab: NSObject, WKNavigationDelegate { func webView(_ w: WKWebView, decidePolicyFor n: WKNavigationAction, decisionHandler d: @escaping @MainActor (WKNavigationActionPolicy) -> Void) { print("new tab asks for:", n.request.url?.absoluteString ?? "-"); d(.cancel) } }
let tab = Tab(); var tabs: [WKWebView] = []
class Nav: NSObject, WKNavigationDelegate, WKScriptMessageHandler, WKUIDelegate {
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for n: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { print("new tab allowed:", n.request.url?.absoluteString ?? "-"); let t = WKWebView(frame: .zero, configuration: c); t.navigationDelegate = tab; tabs.append(t); return t }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { print("page:", m.body) }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("fail", e) }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("fail", e) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("the page crashed"); exit(3) }
}
let nav = Nav(), cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent(); cfg.mediaTypesRequiringUserActionForPlayback = []; cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
cfg.userContentController.add(nav, name: "log")
cfg.userContentController.addUserScript(WKUserScript(source: "for (const k of ['error','warn']) { const f = console[k]; console[k] = (...a) => { webkit.messageHandlers.log.postMessage(k + ': ' + a.map(String).join(' ').slice(0, 900)); f.apply(console, a) } } addEventListener('error', e => webkit.messageHandlers.log.postMessage('error: ' + e.message + ' ' + e.filename + ':' + e.lineno)); addEventListener('unhandledrejection', e => webkit.messageHandlers.log.postMessage('rejected: ' + (e.reason && e.reason.stack || e.reason)))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: cfg); view.navigationDelegate = nav; view.uiDelegate = nav
if a[4] == "phone" { view.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" }
let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: W, height: H), styleMask: [.borderless], backing: .buffered, defer: false)
win.contentView = view; win.alphaValue = 0.01; win.ignoresMouseEvents = true; win.level = .floating; win.orderFrontRegardless()
if ProcessInfo.processInfo.environment["HIDDEN"] == nil, view.responds(to: Selector(("_setWindowOcclusionDetectionEnabled:"))) { view.setValue(false, forKey: "windowOcclusionDetectionEnabled") }   // keep drawing though nobody can see it
view.load(URLRequest(url: URL(string: a[1])!))
func finish(_ s: String, _ c: Int32) { print(real.changeCount == had ? "your clipboard: untouched" : "YOUR CLIPBOARD CHANGED (by this or by you)"); print(s); exit(c) }
func js(_ s: String) async throws -> Any? { try await view.callAsyncJavaScript(s, arguments: [:], in: nil, contentWorld: .page) }
Task { @MainActor in
  let t0 = Date(); var ok = false
  while Date().timeIntervalSince(t0) < 60 { try await Task.sleep(nanoseconds: 150_000_000); if let r = try? await js("return !!document.body && document.body.classList.contains('ready')") as? Bool, r { ok = true; break } }
  print(String(format: "ready: %@ after %.1f s", ok ? "yes" : "NO", Date().timeIntervalSince(t0)))
  var i = 5
  while i + 1 < a.count {
    if a[i + 1].hasPrefix("click:") {
      let q = a[i + 1].dropFirst(6); guard let r = try? await js("const r = document.querySelector('\(q)').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]") as? [Double] else { print("nothing to click:", q); i += 2; continue }
      let p = NSPoint(x: r[0], y: H - r[1]); for (k, n) in [(NSEvent.EventType.mouseMoved, 0), (.leftMouseDown, 1), (.leftMouseUp, 1)] { if let e = NSEvent.mouseEvent(with: k, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: n, pressure: k == .leftMouseDown ? 1 : 0) { win.sendEvent(e) }; try? await Task.sleep(nanoseconds: 60_000_000) }
      try? await Task.sleep(nanoseconds: 1_200_000_000); let P = NSPasteboard.general; print("clicked", q, "| private clipboard:", P.types?.map { $0.rawValue }.joined(separator: " ") ?? "-", P.data(forType: .png).map { "png \($0.count)" } ?? "", (P.string(forType: .string) ?? "").prefix(60).replacingOccurrences(of: "\n", with: " / "))
    } else { do { if let r = try await js(a[i + 1]) { print(a[i].split(separator: "/").last ?? "", r) } } catch { print("script failed:", (error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error) } }
    if a[i] != "-" { let c = WKSnapshotConfiguration(); c.afterScreenUpdates = false; if let im = try? await view.takeSnapshot(configuration: c), let t = im.tiffRepresentation, let b = NSBitmapImageRep(data: t), let p = b.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: a[i])) } }
    i += 2
  }
  finish("done", 0)
}
DispatchQueue.main.asyncAfter(deadline: .now() + 170) { finish("ran out of time", 2) }
app.run()
