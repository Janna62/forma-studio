import SwiftUI
import WebKit

struct SlideEditor: NSViewRepresentable {
  let source: Project
  let site: Bool
  let review: Bool
  let brands: Bool
  let assets: Bool
  let selection: [String]
  let finish: (Project?) -> Void
  final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    let editor: SlideEditor
    init(_ editor: SlideEditor) { self.editor = editor }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
      guard let data = try? JSONEncoder().encode(editor.source) else { editor.finish(nil);return }
      webView.callAsyncJavaScript("p = JSON.parse(data); if(site) siteStudio(selection); else if(assets) await assetStudio(selection); else if(brands) await brandStudio(); else if(review) smartReview(); else deckStudio()", arguments:["site":editor.site,"assets":editor.assets,"selection":editor.selection,"brands":editor.brands,"review":editor.review,"data":String(decoding:data,as:UTF8.self)], in:nil,in:.page) { result in
        if case .failure(let error) = result { self.alert(error.localizedDescription) }
      }
    }
    func alert(_ message:String) {
      let alert = NSAlert()
      alert.messageText = editor.site ? "Сайт и прототип" : editor.assets ? "Элементы" : editor.brands ? "Бренды" : editor.review ? "Проверка макета" : "Презентация"
      alert.informativeText = message
      alert.runModal()
    }
    func userContentController(_ userContentController: WKUserContentController,didReceive message:WKScriptMessage) {
      guard message.frameInfo.isMainFrame,let info = message.body as? [String:Any] else { return }
      if let format = info["format"] as? String,["pdf","pptx","html"].contains(format),
         let encoded = info["data"] as? String,let data = Data(base64Encoded:encoded) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = editor.source.title.replacingOccurrences(of:"/",with:"-") + "." + format
        guard panel.runModal() == .OK,let url = panel.url else { return }
        do { try data.write(to:url,options:.atomic) } catch { alert(error.localizedDescription) }
      } else if let json = info["project"] as? String {
        do {
          let result = try Project.load(Data(json.utf8))
          guard result.id == editor.source.id && result.boards.count <= 100 else { throw CocoaError(.fileReadCorruptFile) }
          editor.finish(result)
        } catch { alert(error.localizedDescription) }
      } else if info["cancel"] as? Bool == true { editor.finish(nil) }
    }
  }
  func makeCoordinator() -> Bridge { Bridge(self) }
  func makeNSView(context:Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    config.userContentController.add(context.coordinator,name:"slides")
    let store = BrandStore(directory:Editor.folder.appendingPathComponent(assets ? "Assets" : "Brands"))
    if brands || assets { config.userContentController.addScriptMessageHandler(store,contentWorld:.page,name:"brandStore") }
    let view = WKWebView(frame:.zero,configuration:config)
    if brands || assets { view.uiDelegate = store }
    view.navigationDelegate = context.coordinator
    let dir = Bundle.main.resourceURL!.appendingPathComponent("Web")
    view.loadFileURL(dir.appendingPathComponent("slides.html"),allowingReadAccessTo:dir)
    return view
  }
  func updateNSView(_ view:WKWebView,context:Context) {}
  static func dismantleNSView(_ view:WKWebView,coordinator:Bridge) {
    view.configuration.userContentController.removeScriptMessageHandler(forName:"slides")
    view.configuration.userContentController.removeScriptMessageHandler(forName:"brandStore",contentWorld:.page)
  }
}
struct DeckOptions: Codable, Equatable {
  var master: Int?
  var numbered, usePaper: Bool?
  var caption, accent: String?
}
