import SwiftUI
import JavaScriptCore
import UniformTypeIdentifiers

final class ConceptEngine {
  let js: JSContext
  private(set) var report = ""
  init() throws {
    guard let url = Bundle.main.url(forResource:"concepts",withExtension:"js",subdirectory:"Web"),
      let context = JSContext() else { throw DesignError("Не удалось загрузить конструктор эскизов.") }
    js = context
    context.evaluateScript(try String(contentsOf:url,encoding:.utf8))
  }
  func palette(_ image: NSImage) throws -> [String] {
    guard let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:32,pixelsHigh:32,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0),
      let ctx = NSGraphicsContext(bitmapImageRep:rep) else { throw DesignError("Не удалось прочитать изображение.") }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = ctx
    image.draw(in:NSRect(x:0,y:0,width:32,height:32))
    NSGraphicsContext.restoreGraphicsState()
    var samples = [[Int]]()
    for y in 0..<32 {
      for x in 0..<32 {
        if let c = rep.colorAt(x:x,y:y)?.usingColorSpace(.sRGB), c.alphaComponent > 0.5 {
          samples.append([c.redComponent,c.greenComponent,c.blueComponent].map { min(255,max(0,Int($0*255))) })
        }
      }
    }
    guard let colors = js.objectForKeyedSubscript("conceptPalette")?.call(withArguments:[samples])?.toArray() as? [String], !colors.isEmpty else {
      throw DesignError("Нет видимых цветов. Выбери другое изображение.")
    }
    report = js.objectForKeyedSubscript("referenceReport")?.call(withArguments:[samples])?.toString() ?? ""
    return colors
  }
  func generate(_ prompt:String,_ sheet:Sheet,_ colors:[String]) throws -> [Sheet] {
    let ids = (0..<60).map { _ in UUID().uuidString }
    guard let result = js.objectForKeyedSubscript("conceptSheets")?.call(withArguments:[prompt,sheet.W,sheet.H,colors,ids])?.toArray() else {
      throw DesignError("Не удалось создать варианты.")
    }
    return try JSONDecoder().decode([Sheet].self,from:JSONSerialization.data(withJSONObject:result))
  }
}
extension DesignAssistant {
  func importReference() {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.png,.jpeg,.webP]
    guard panel.runModal() == .OK,let url = panel.url else { return }
    do {
      guard let image = NSImage(contentsOf:url) else { throw DesignError("Не удалось открыть изображение.") }
      let engine = try ConceptEngine()
      reference = try engine.palette(image)
      referenceSummary = engine.report
      self.error = ""
    } catch { self.error = error.localizedDescription }
  }
  var conceptTools: some View {
    VStack(alignment:.leading,spacing:6) {
      HStack {
        Button("Цвета из фото") { importReference() }
        ForEach(reference.indices,id:\.self) { i in
          Circle().fill(shade(reference[i])).frame(width:16,height:16).help("#"+reference[i])
        }
        if !reference.isEmpty {
          Button("Убрать") { reference = []; referenceSummary = "" }
        }
      }
      if !referenceSummary.isEmpty { Text(referenceSummary).font(.caption) }
      if mode != 0 {
        Toggle("Три варианта · 3 запроса",isOn:$multiple)
        if !reference.isEmpty { Text("Модель получит палитру и описание без фото.").font(.caption) }
      } else {
        Button("Создать три эскиза") {
          do {
            choices = try ConceptEngine().generate(prompt,source,reference)
            draft = choices.first
            choice = 0
            original = false
            append = true
            self.error = ""
          } catch { self.error = error.localizedDescription }
        }.disabled(prompt.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty)
      }
    }.disabled(busy)
  }
}
