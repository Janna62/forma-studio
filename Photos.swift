import SwiftUI
import WebKit
import UniformTypeIdentifiers

struct PhotoSettings: Codable, Equatable {
  var zoom, x, y, brightness, contrast, saturation, warmth, tolerance: Int
  var mask: String
  var cut: Bool
}
struct PhotoSession: Identifiable {
  let id = UUID()
  let layer: Layer
  let bytes: Data
  let replacement: String?
}
struct PhotoEditor: NSViewRepresentable {
  let session: PhotoSession
  let finish: (Data?,PhotoSettings?)->Void
  final class Receiver: NSObject, WKScriptMessageHandler {
    let owner: PhotoEditor
    init(_ owner: PhotoEditor) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
      guard message.frameInfo.isMainFrame else { return }
      if let body = message.body as? [String:String],let data = body["data"],let bytes = Data(base64Encoded:data),
        let settings = body["settings"],let options = try? JSONDecoder().decode(PhotoSettings.self,from:Data(settings.utf8)) {
        owner.finish(bytes,options)
      } else { owner.finish(nil,nil) }
    }
  }
  func makeCoordinator() -> Receiver { Receiver(self) }
  func makeNSView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    config.userContentController.add(context.coordinator,name:"photo")
    let view = WKWebView(frame:.zero,configuration:config)
    let dir = Bundle.main.resourceURL!.appendingPathComponent("Web")
    let script = (try? String(contentsOf:dir.appendingPathComponent("photo.js"),encoding:.utf8)) ?? ""
    let css = (try? String(contentsOf:dir.appendingPathComponent("photo.css"),encoding:.utf8)) ?? ""
    let layer = session.layer
    let encoded = (try? JSONEncoder().encode(session.replacement == nil ? layer.photoSettings : nil)) ?? Data()
    let html = """
    <!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
    <style>body{margin:0}\(css)</style><main class="photoRoot"></main>
    <script>\(script)
    const done=body=>window.webkit.messageHandlers.photo.postMessage(body)
    photoStudio(document.querySelector('main'),'\(session.bytes.base64EncodedString())',\(layer.w/layer.h),JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('\(encoded.base64EncodedString())'),c=>c.charCodeAt(0)))), (data,options)=>done({data,settings:JSON.stringify(options)}),()=>done({}))
    </script>
    """
    view.loadHTMLString(html,baseURL:nil)
    return view
  }
  func updateNSView(_ view: WKWebView,context:Context) {}
  static func dismantleNSView(_ view: WKWebView,coordinator:Receiver) {
    view.configuration.userContentController.removeScriptMessageHandler(forName:"photo")
  }
}
extension Editor {
  func editPhoto(_ a:Layer, replace:Bool) {
    var source = a.originalPhoto ?? a.data
    var name: String?
    if replace {
      let panel = NSOpenPanel()
      panel.allowedContentTypes = [.png,.jpeg,.webP,.heic,.tiff]
      guard panel.runModal() == .OK,let url = panel.url else { return }
      source = try? Data(contentsOf:url)
      name = url.lastPathComponent
    }
    guard var bytes = source,let image = NSImage(data:bytes) else { issue = "Не удалось открыть фото.";return }
    if !bytes.starts(with:[137,80,78,71]) && !bytes.starts(with:[255,216]) && !bytes.starts(with:[82,73,70,70]) {
      guard let tiff = image.tiffRepresentation,let rep = NSBitmapImageRep(data:tiff),
        let png = rep.representation(using:.png,properties:[:]) else { issue = "Не удалось преобразовать фото.";return }
      bytes = png
    }
    photoSession = PhotoSession(layer:a,bytes:bytes,replacement:name)
  }
  func photoTools(_ i:Int, _ a:Layer) -> some View {
    VStack(alignment:.leading,spacing:8) {
      Button("Фотостудия") { editPhoto(a,replace:false) }
      Button("Заменить фото") { editPhoto(a,replace:true) }
      if let original = a.originalPhoto {
        Button("Вернуть оригинал") {
          remember()
          page.items[i].data = original
          page.items[i].originalPhoto = nil
          page.items[i].photoSettings = nil
        }
      }
    }
  }
  var photoShelf: some View {
    var seen = Set<Data>()
    let photos = doc.boards.flatMap(\.items).filter { a in
      guard a.kind == "I",let data = a.originalPhoto ?? a.data else { return false }
      return seen.insert(data).inserted
    }
    return Group {
      if !photos.isEmpty {
        DisclosureGroup("Фото проекта · " + String(photos.count)) {
          LazyVGrid(columns:[GridItem(.adaptive(minimum:60))]) {
            ForEach(photos.indices,id:\.self) { i in
              let a = photos[i]
              if let data = a.originalPhoto ?? a.data, let image = NSImage(data:data) {
                Button {
                  let scale = 0.75*min(page.W/image.size.width,page.H/image.size.height)
                  let q = Layer(kind:"I",label:a.label,x:page.W/2,y:page.H/2,w:max(1,image.size.width*scale),h:max(1,image.size.height*scale),data:data)
                  remember()
                  page.items.append(q)
                  chosen = q.id
                  extra = []
                } label: {
                  Image(nsImage:image).resizable().scaledToFill().frame(width:56,height:56).clipped()
                }.buttonStyle(.plain).help("Добавить оригинал " + a.label)
              }
            }
          }
        }
      }
    }
  }
}
