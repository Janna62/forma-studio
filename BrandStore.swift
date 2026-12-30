import WebKit
import UniformTypeIdentifiers

@MainActor final class BrandStore: NSObject, WKScriptMessageHandlerWithReply, WKUIDelegate {
  let directory: URL
  init(directory:URL) { self.directory = directory }
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if navigationAction.navigationType == .linkActivated,let url = navigationAction.request.url,url.scheme == "https" {
      NSWorkspace.shared.open(url)
    }
    return nil
  }
  func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping ([URL]?)->Void) {
    guard frame.isMainFrame else { completionHandler(nil);return }
    let panel = NSOpenPanel()
    panel.allowedContentTypes = directory.lastPathComponent == "Assets" ? [.png,.jpeg,.webP,.json] : [.png,.jpeg,.webP]
    completionHandler(panel.runModal() == .OK ? panel.urls : nil)
  }
  func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,replyHandler:@escaping (Any?,String?)->Void) {
    guard message.frameInfo.isMainFrame,let body = message.body as? [String:Any],let op = body["op"] as? String else { replyHandler(nil,"Неверная команда.");return }
    do {
      try FileManager.default.createDirectory(at:directory,withIntermediateDirectories:true)
      func load(_ url:URL) throws -> [String:Any] {
        guard let value = try JSONSerialization.jsonObject(with:Data(contentsOf:url)) as? [String:Any] else { throw CocoaError(.fileReadCorruptFile) }
        return value
      }
      func url(_ id:String) throws -> URL {
        guard let uuid = UUID(uuidString:id) else { throw CocoaError(.fileReadInvalidFileName) }
        return directory.appendingPathComponent(uuid.uuidString+".json")
      }
      if op == "save",let value = body["value"] as? [String:Any],let id = value["id"] as? String {
        if directory.lastPathComponent == "Assets" {
          let target = value["libraryId"] as? String ?? ""
          if !target.isEmpty {
            let lib = try load(url(target))
            guard lib["library"] as? Bool == true else { throw CocoaError(.fileReadCorruptFile) }
          }
          if let command = value["manage"] as? String {
            if command == "move_forma_element", let item = value["elementId"] as? String {
              let file = try url(item)
              var row = try load(file)
              guard row["edition"] == nil && row["library"] == nil else { throw CocoaError(.fileReadCorruptFile) }
              row["libraryId"] = target
              try JSONSerialization.data(withJSONObject:row).write(to:file,options:.atomic)
              replyHandler(["id":item],nil)
              return
            }
            let rename = command == "rename_forma_library"
            guard rename || command == "create_forma_library", let name = value["title"] as? String, !name.isEmpty, name.count <= 80 else { throw CocoaError(.fileReadCorruptFile) }
            let libID = rename ? target : UUID().uuidString
            let files = try FileManager.default.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil)
            for file in files where file.pathExtension == "json" {
              if let lib = try? load(file), lib["library"] as? Bool == true, lib["id"] as? String != libID, (lib["title"] as? String)?.lowercased() == name.lowercased() {
                replyHandler(nil,"Библиотека с таким названием уже есть.")
                return
              }
            }
            let row:[String:Any] = ["id":libID,"library":true,"title":name]
            try JSONSerialization.data(withJSONObject:row).write(to:url(libID),options:rename ? .atomic : .withoutOverwriting)
            replyHandler(row,nil)
            return
          }
        }
        let data = try JSONSerialization.data(withJSONObject:value)
        guard data.count < (directory.lastPathComponent == "Assets" ? 6000000 : 1100000) else { throw CocoaError(.fileWriteOutOfSpace) }
        try data.write(to:url(id),options:.withoutOverwriting)
        replyHandler(value,nil)
      } else if op == "read",let id = body["value"] as? String {
        replyHandler(try load(url(id)),nil)
      } else if op == "list" {
        let files = try FileManager.default.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil)
        let entries = files.compactMap { file -> [String:Any]? in
          guard file.pathExtension=="json",UUID(uuidString:file.deletingPathExtension().lastPathComponent) != nil,var row = try? load(file) else { return nil }
          row.removeValue(forKey:"logo")
          return row
        }
        replyHandler(entries,nil)
      } else { replyHandler(nil,"Проверь выбранный бренд.") }
    } catch { replyHandler(nil,"Не удалось прочитать или сохранить данные библиотеки.") }
  }
}
