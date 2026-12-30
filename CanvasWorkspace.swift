import SwiftUI
import WebKit

struct CanvasWorkspace: NSViewRepresentable {
  let id:UUID?
  @MainActor final class Delegate:NSObject,WKNavigationDelegate,WKDownloadDelegate,WKUIDelegate {
    var retries = 0
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error) {
      if retries<4 { retries+=1;DispatchQueue.main.asyncAfter(deadline:.now()+0.5){ webView.reload() } }
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
      if action.shouldPerformDownload { decisionHandler(.download);return }
      guard let url=action.request.url else {decisionHandler(.cancel);return}
      if url.host=="127.0.0.1" && url.port==41837 {decisionHandler(.allow);return}
      if url.scheme=="https" && action.navigationType == .linkActivated {NSWorkspace.shared.open(url)}
      decisionHandler(.cancel)
    }
    func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){ download.delegate=self }
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void){
      let panel=NSSavePanel()
      panel.nameFieldStringValue=suggestedFilename
      completionHandler(panel.runModal() == .OK ? panel.url : nil)
    }
    func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping ([URL]?)->Void){
      let panel=NSOpenPanel()
      panel.allowsMultipleSelection=parameters.allowsMultipleSelection
      completionHandler(panel.runModal() == .OK ? panel.urls : nil)
    }
  }
  func makeCoordinator()->Delegate{Delegate()}
  func makeNSView(context:Context)->WKWebView{
    let view=WKWebView()
    view.navigationDelegate=context.coordinator;view.uiDelegate=context.coordinator
    view.load(URLRequest(url:URL(string:"http://127.0.0.1:41837/"+(id.map{"#"+$0.uuidString} ?? ""))!))
    return view
  }
  func updateNSView(_ v:WKWebView,context:Context){}
}
