import SwiftUI
import UniformTypeIdentifiers

struct ExtraFill: Codable, Equatable {var ink:String;var alpha:Double}
struct CanvasNote: Codable, Equatable {var id:String;var x,y:Double;var text:String;var done:Bool;var time:Double}
struct Layer: Identifiable, Codable, Equatable {
  var id = UUID()
  var linkTo: String?
  var fillAlpha, padding: Double?
  var corners:[Double]?
  var fills:[ExtraFill]?
  var pinX,pinY,crossAlign,stateName,transitionName:String?
  var kind: String
  var label: String
  var x: Double = 540, y: Double = 675, w: Double = 450, h: Double = 450
  var size: Double = 90
  var ink = "212323"
  var data: Data?
  var originalPhoto: Data?
  var photoSettings: PhotoSettings?
  var family: String?
  var align: String?
  var wrap: Bool?
  var arc, wave, stretch: Double?
  var runs: [TypeRun]?
  var weight: Bool?
  var angle, alpha, radius, blur, tracking, leading: Double?
  var endInk: String?
  var italic: Bool?
  var group: UUID?
  var curves: [[[Double]]]?
  var openPath, radial, dashed, noFill: Bool?
  var midInk, stroke, glow, blend: String?
  var shadowX, shadowY, shadowOpacity: Double?
  var shadowInk: String?
  var line, softness, light, inner, secondShadow, grain, glass: Double?
  var mixing: BlendMode {
    switch blend {
    case "multiply": return .multiply
    case "screen": return .screen
    case "overlay": return .overlay
    case "difference": return .difference
    default: return .normal
    }
  }
  var validCurves: Bool {
    guard kind == "V" else { return true }
    guard let curves, !curves.isEmpty else { return false }
    return curves.allSatisfy {
      $0.count >= 2 && $0.allSatisfy { $0.count == 6 && $0.allSatisfy { abs($0) <= 100 } }
    }
  }

  var colorStyle, typeStyle: String?
  var component: UUID?
  var flow: String?
  var gap: Double?
  var folder, layerName: String?
  var hidden, locked, isMask: Bool?
  var path: String { folder ?? "" }
  var visible: Bool { hidden != true && isMask != true }
  var maskEligible: Bool { kind == "R" || kind == "O" }
  func belongs(_ container: String) -> Bool {
    !container.isEmpty && (path == container || path.hasPrefix(container + "/"))
  }
  var maskPath: Path {
    let rect = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
    let shape =
      kind == "O"
      ? Path(ellipseIn: rect) : Path(roundedRect: rect, cornerRadius: max(0, radius ?? 0))
    return shape.applying(
      CGAffineTransform(translationX: x, y: y).rotated(by: (angle ?? 0) * Double.pi / 180))
  }

  var symbol: String {
    kind == "V"
      ? "pencil.tip"
      : kind == "T" ? "textformat" : kind == "O" ? "circle" : kind == "I" ? "photo" : "square"
  }
  var name: String {
    if let layerName, !layerName.isEmpty { return layerName }
    return kind == "V"
      ? "Контур"
      : kind == "I" ? label : kind == "T" ? label : kind == "O" ? "Эллипс" : "Прямоугольник"
  }
}
struct Sheet: Codable, Equatable {
  var screenID, screenName: String?
  var notes:[CanvasNote]?
  func masks(_ a: Layer) -> [Layer] {
    items.filter { $0.isMask == true && $0.maskEligible && $0.hidden != true && a.belongs($0.path) }
  }
  var width, height: Int?
  var W: Double { Double(width ?? 1080) }
  var H: Double { Double(height ?? 1350) }
  var paper = "F4EEDC"
  var items: [Layer] = [
    Layer(kind: "O", label: "", x: 546, y: 750, w: 852, h: 852, ink: "FF552B"),
    Layer(kind: "O", label: "", x: 546, y: 902, w: 548, h: 548, ink: "212323"),
    Layer(kind: "O", label: "", x: 546, y: 1026, w: 300, h: 300, ink: "F4EEDC"),
    Layer(kind: "T", label: "ORBIT", x: 535, y: 205, size: 289),
    Layer(
      kind: "T",
      label: "FORMA     /     VISUAL STUDIES                                     VOL.  01", y: 1260,
      size: 26),
  ]
}
let palette = ["212323", "F4EEDC", "FF552B", "4149ED", "D6FA65", "FFBBD0", "FFFFFF", "7557CF"]
func shade(_ s: String) -> Color {
  let n = Int(s, radix: 16) ?? 0
  return Color(
    red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255
  )
}
struct Project: Codable, Equatable, Identifiable {
  var id = UUID()
  var archived:Bool?
  var title = "Новый проект"
  var boards = [Sheet(items: [])]
  var active = 0
  var styles: [BrandStyle]?
  var deck: DeckOptions?
  static func load(_ bytes: Data) throws -> Project {
    let decoder = JSONDecoder()
    let p: Project
    if let v = try? decoder.decode(Project.self, from: bytes) {
      p = v
    } else {
      p = Project(title: "Импорт", boards: [try decoder.decode(Sheet.self, from: bytes)])
    }
    guard p.boards.indices.contains(p.active),
      p.boards.allSatisfy({ b in
        (16...8192).contains(b.W) && (16...8192).contains(b.H)
          && Set(b.items.map { $0.id }).count == b.items.count
          && b.items.allSatisfy {
            $0.validCurves && (1...8192).contains($0.w) && (1...8192).contains($0.h)
              && (1...500).contains($0.size)
          }
      })
    else { throw CocoaError(.fileReadCorruptFile) }
    return p
  }
}
func hex(_ c: Color) -> String {
  guard let rgb = NSColor(c).usingColorSpace(.sRGB) else { return "000000" }
  return [rgb.redComponent, rgb.greenComponent, rgb.blueComponent].map {
    String(format: "%02X", Int(($0 * 255).rounded()))
  }.joined()
}
func snap(_ value: Double, _ targets: [Double], _ threshold: Double) -> Double {
  guard let t = targets.min(by: { abs(value - $0) < abs(value - $1) }), abs(value - t) < threshold
  else { return value }
  return t
}
struct GraphicShape: Shape {
  let a: Layer
  func path(in r: CGRect) -> Path {
    if a.kind == "O" { return Path(ellipseIn: r) }
    if a.kind == "R", let c=a.corners, c.count==4 {
      return UnevenRoundedRectangle(topLeadingRadius:c[0],bottomLeadingRadius:c[3],bottomTrailingRadius:c[2],topTrailingRadius:c[1],style:.circular).path(in:r)
    }
    if a.kind != "V" { return Path(roundedRect: r, cornerRadius: max(0, a.radius ?? 0)) }
    var p = Path()
    func pt(_ v: [Double], _ j: Int = 0) -> CGPoint {
      CGPoint(
        x: r.minX + (v[0] + (j == 0 ? 0 : v[j])) * r.width,
        y: r.minY + (v[1] + (j == 0 ? 0 : v[j + 1])) * r.height)
    }
    for contour in a.curves ?? [] where contour.count >= 2 && contour.allSatisfy({ $0.count == 6 })
    {
      p.move(to: pt(contour[0]))
      for n in 1..<(contour.count + (a.openPath == true ? 0 : 1)) {
        let v = contour[n % contour.count]
        p.addCurve(to: pt(v), control1: pt(contour[n - 1], 4), control2: pt(v, 2))
      }
      if a.openPath != true { p.closeSubpath() }
    }
    return p
  }
}
extension Layer {
  var geometric: Bool {
    ["R", "O", "V"].contains(kind) && openPath != true && locked != true && visible
  }
  var absolutePath: Path {
    let r = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
    return GraphicShape(a: self).path(in: r).applying(
      CGAffineTransform(translationX: x, y: y).rotated(by: (angle ?? 0) * Double.pi / 180))
  }
  func combined(_ top: Layer, _ op: String) -> Layer? {
    let a = absolutePath
    let b = top.absolutePath
    let result: Path
    switch op {
    case "Объединить": result = a.union(b, eoFill: true)
    case "Вычесть верхнюю": result = a.subtracting(b, eoFill: true)
    case "Пересечение": result = a.intersection(b, eoFill: true)
    default: result = a.symmetricDifference(b, eoFill: true)
    }
    return vector(result, op)
  }
  func vector(_ result: Path, _ op: String) -> Layer? {
    let rect = result.boundingRect
    guard !rect.isEmpty, rect.width <= 8192, rect.height <= 8192 else { return nil }
    var list = [[[Double]]]()
    var points = [[Double]]()
    let width = max(1, rect.width)
    let height = max(1, rect.height)
    func point(_ v: CGPoint) -> [Double] {
      [(v.x - rect.minX) / width, (v.y - rect.minY) / height, 0, 0, 0, 0]
    }
    func end() {
      if points.count > 2, let last = points.last, abs(last[0] - points[0][0]) < 0.0000001,
        abs(last[1] - points[0][1]) < 0.0000001
      {
        points[0][2] = last[2]
        points[0][3] = last[3]
        points.removeLast()
      }
      if points.count >= 2 { list.append(points) }
      points = []
    }
    result.forEach { e in
      switch e {
      case .move(let to):
        end()
        points.append(point(to))
      case .line(let to): points.append(point(to))
      case .quadCurve(let to, let c):
        guard let prev = points.last else { return }
        var node = point(to)
        let ctrl = point(c)
        for d in 0...1 {
          points[points.count - 1][4 + d] = (ctrl[d] - prev[d]) * 2 / 3
          node[2 + d] = (ctrl[d] - node[d]) * 2 / 3
        }
        points.append(node)
      case .curve(let to, let c1, let c2):
        guard let prev = points.last else { return }
        var node = point(to)
        for d in 0...1 {
          points[points.count - 1][4 + d] = point(c1)[d] - prev[d]
          node[2 + d] = point(c2)[d] - node[d]
        }
        points.append(node)
      case .closeSubpath: end()
      }
    }
    end()
    var out = self
    out.kind = "V"
    out.id = UUID()
    out.layerName = op
    out.angle = 0
    out.curves = list
    out.x = rect.midX
    out.y = rect.midY
    out.w = width
    out.h = height
    return out.validCurves ? out : nil
  }
}
struct Piece: View {
  var paint: AnyShapeStyle {
    let colors = [a.ink, a.midInk, a.endInk].compactMap { $0 }.map(shade)
    if a.endInk == nil { return AnyShapeStyle(shade(a.ink)) }
    if a.radial == true {
      return AnyShapeStyle(
        RadialGradient(
          colors: colors, center: .center, startRadius: 0, endRadius: max(a.w, a.h) / 2))
    }
    return AnyShapeStyle(
      LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
  }

  let a: Layer
  var body: some View {
    Group {
      if let data = a.data, let image = NSImage(data: data) {
        Image(nsImage: image).resizable().frame(width: a.w, height: a.h)
      } else if a.kind == "T" {
        if a.wrap == true || a.arc != nil || a.wave != nil || a.stretch != nil || a.align != nil
          || a.runs != nil
        {
          LetterView(layer: a, fill: paint)
        } else {
          Text(verbatim: a.label).font(
            a.family.map { Font.custom($0, size: a.size) } ?? .system(size: a.size)
          ).bold(a.weight ?? true).italic(a.italic ?? false).tracking(a.tracking ?? 0)
            .lineSpacing(a.leading ?? 0).fixedSize()
        }
      } else {
        let shape = GraphicShape(a: a)
        let width = max(0, a.line ?? 0)
        ZStack {
          shape.fill(
            a.noFill == true ? AnyShapeStyle(Color.clear) : paint, style: FillStyle(eoFill: true))
          .opacity(((a.glass ?? 0) > 0 ? 0.24 : 1) * (a.fillAlpha ?? 1))
          if let fills=a.fills, a.noFill != true {
            ForEach(fills.indices,id:\.self) { i in
              shape.fill(shade(fills[i].ink),style:FillStyle(eoFill:true)).opacity(fills[i].alpha)
            }
          }
          if let depth = a.inner, depth > 0 {
            shape.stroke(Color.black.opacity(0.55), lineWidth: depth).blur(radius: depth / 2)
              .clipShape(shape, style: FillStyle(eoFill: true))
          }
          if let grain = a.grain, grain > 0 {
            Canvas { ctx, size in
              var seed: UInt64 = 13
              func random() -> Double {
                seed = seed &* 1_664_525 &+ 1_013_904_223
                return Double(seed & 0xffff_ffff) / 4_294_967_296
              }
              var dots = Path()
              for _ in 0..<Int(min(12000, size.width * size.height / 18)) {
                dots.addRect(
                  CGRect(x: random() * size.width, y: random() * size.height, width: 2, height: 2))
              }
              ctx.fill(dots, with: .color(.white.opacity(grain)))
            }.clipShape(shape, style: FillStyle(eoFill: true))
          }
          if width > 0 {
            shape.stroke(
              shade(a.stroke ?? "212323"),
              style: StrokeStyle(
                lineWidth: width, lineCap: .round, lineJoin: .round,
                dash: a.dashed == true ? [width * 3, width * 2] : []))
          }
        }.frame(width: a.w, height: a.h)
      }
    }.foregroundStyle(paint)
      .blur(radius: max(0, a.softness ?? 0))
      .shadow(
        color: (a.light ?? 0) > 0 ? shade(a.glow ?? a.ink) : .clear, radius: max(0, a.light ?? 0)
      )
      .shadow(
        color: (a.secondShadow ?? 0) > 0 ? .black.opacity(0.3) : .clear,
        radius: max(0, a.secondShadow ?? 0), x: (a.secondShadow ?? 0) / 2, y: a.secondShadow ?? 0
      )
      .shadow(
        color: shade(a.shadowInk ?? "000000").opacity((a.blur ?? 0) > 0 ? (a.shadowOpacity ?? 0.32) : 0), radius: a.blur ?? 0,
        x: a.shadowX ?? 0, y: a.shadowY ?? ((a.blur ?? 0) / 2)
      )
      .opacity((a.alpha ?? 1) * (a.kind == "T" ? a.fillAlpha ?? 1 : 1)).blendMode(a.mixing)
  }
}
struct ClipRegion: Shape {
  let masks: [Layer]
  let offset: CGPoint
  let factor: Double
  func path(in rect: CGRect) -> Path {
    var result = Path(rect)
    for m in masks {
      result = result.intersection(
        m.maskPath.applying(
          CGAffineTransform(translationX: offset.x, y: offset.y).scaledBy(x: factor, y: factor)))
    }
    return result
  }
}
struct PrintView: View {
  var page: Sheet
  var body: some View {
    ZStack(alignment: .topLeading) {
      shade(page.paper)
      ForEach(page.items.filter { $0.visible }) { a in
        GlassPiece(a:a,page:page).rotationEffect(.degrees(a.angle ?? 0)).position(x: a.x, y: a.y)
          .clipShape(ClipRegion(masks: page.masks(a), offset: .zero, factor: 1))
      }
    }.frame(width: page.W, height: page.H).clipped()
  }
}
@MainActor func png(_ page: Sheet) throws -> Data {
  let r = ImageRenderer(content: PrintView(page: page))
  guard let cg = r.cgImage,
    let bytes = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])
  else { throw CocoaError(.fileWriteUnknown) }
  return bytes
}
@MainActor func designBytes(_ pages:[Sheet], _ format:String) throws -> Data {
  guard let first = pages.first else { throw CocoaError(.fileWriteUnknown) }
  if format == "png" { return try png(first) }
  if format == "jpeg" {
    guard let cg = ImageRenderer(content:PrintView(page:first)).cgImage,
      let bytes = NSBitmapImageRep(cgImage:cg).representation(using:.jpeg,properties:[.compressionFactor:0.94])
    else { throw CocoaError(.fileWriteUnknown) }
    return bytes
  }
  let data = NSMutableData()
  var rect = CGRect(x:0,y:0,width:first.W*0.75,height:first.H*0.75)
  guard let consumer = CGDataConsumer(data:data), let pdf = CGContext(consumer:consumer,mediaBox:&rect,nil) else { throw CocoaError(.fileWriteUnknown) }
  for board in pages {
    try autoreleasepool {
      guard let cg = ImageRenderer(content:PrintView(page:board)).cgImage else { throw CocoaError(.fileWriteUnknown) }
      var box = CGRect(x:0,y:0,width:board.W*0.75,height:board.H*0.75)
      pdf.beginPage(mediaBox:&box)
      pdf.draw(cg,in:box)
      pdf.endPage()
    }
  }
  pdf.closePDF()
  return data as Data
}
func resized(_ a: Layer, _ sx: Double, _ sy: Double, _ dx: Double, _ dy: Double) -> Layer {
  var b = a
  let t = (a.angle ?? 0) * Double.pi / 180
  let u = dx * cos(t) + dy * sin(t)
  let v = dy * cos(t) - dx * sin(t)
  b.w = min(8192, max(1, a.w + sx * u))
  b.h = min(8192, max(1, a.h + sy * v))
  let mx = sx * (b.w - a.w) / 2
  let my = sy * (b.h - a.h) / 2
  b.x += mx * cos(t) - my * sin(t)
  b.y += mx * sin(t) + my * cos(t)
  return b
}
struct MaskedLayer: ViewModifier {
  let masks: [Layer]
  let offset: CGPoint
  let factor: Double
  @ViewBuilder func body(content: Content) -> some View {
    if masks.isEmpty {
      content
    } else {
      content.clipShape(ClipRegion(masks: masks, offset: offset, factor: factor))
    }
  }
}
struct Editor: View {
  @AppStorage("FormaTypeSamples09") var typeData = Data()
  @State var styleTitle = ""
  @State var highlightRange = NSRange(location:0,length:0)
  @State var highlightLayer: UUID?
  @State var highlightColor = Color.indigo
  var samples: [TypeSample] { (try? JSONDecoder().decode([TypeSample].self, from: typeData)) ?? [] }
  @State var slidesOpen = false
  @State var siteOpen = false
  @State var fullCanvas = false
  @State var projectQuery = ""
  @State var trashView = false
  @State var checkingDesign = false
  @State var brandsOpen = false
  @State var assetsOpen = false
  @State var photoSession: PhotoSession?
  @State private var assistant = false
  @State private var credentials = [String: String]()

  @State var zoom = 1.0
  @State var pan = CGSize.zero
  @GestureState var moving = CGSize.zero
  @GestureState var pinch = 1.0
  @State var future = [Project]()
  @State var hand = false
  @State var status = "Черновик"
  static let draft = URL.applicationSupportDirectory.appendingPathComponent(
    "Forma Studio/Draft.json")
  func fit() {
    zoom = 1
    pan = .zero
    hand = false
  }
  func undo() {
    if let s = prior.popLast() {
      future.append(doc)
      doc = s
      extra = []
      chosen = nil
    }
  }
  func redo() {
    if let s = future.popLast() {
      prior.append(doc)
      doc = s
      extra = []
      chosen = nil
    }
  }

  @State var colorName = ""
  @State var typeName = ""
  @State var doc = Project()
  @State var home = true
  @State var library = [Project]()
  @State var extra = Set<UUID>()
  @State var rulers = false
  @State var gridMode = 0
  @State var gridStep = 32
  @State var gridColumns = 12
  @State var guides = true
  @State var gx: Double?
  @State var gy: Double?
  var page: Sheet {
    get { doc.boards[doc.active] }
    nonmutating set { doc.boards[doc.active] = newValue }
  }
  @State private var baseline: Project?
  @State private var stamp: Date?
  func disk(_ id: UUID) -> URL { Self.folder.appendingPathComponent(id.uuidString + ".json") }
  func modified(_ u: URL) -> Date? {
    try? u.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
  }
  func reloadIfNeeded() {
    if home {
      if modified(Self.folder) != stamp {
        refresh()
        stamp = modified(Self.folder)
      }
      return
    }
    guard !assistant, !slidesOpen, photoSession == nil, origin == nil, doc == baseline, modified(disk(doc.id)) != stamp,
      let next = try? Project.load(Data(contentsOf: disk(doc.id))), next.id == doc.id
    else { return }
    stamp = modified(disk(doc.id))
    baseline = next
    doc = next
    chosen = nil
    extra = []
    prior = []
    future = []
    fit()
  }
  static let folder = draft.deletingLastPathComponent().appendingPathComponent("Projects")
  func refresh() {
    let files =
      (try? FileManager.default.contentsOfDirectory(
        at: Self.folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
    func date(_ u: URL) -> Date {
      (try? u.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate)
        ?? .distantPast
    }
    library = files.filter { $0.pathExtension == "json" }.sorted { date($0) > date($1) }.compactMap
    { try? Project.load(Data(contentsOf: $0)) }
  }
  @discardableResult func saveDraft() -> Bool {
    do {
      try FileManager.default.createDirectory(at: Self.folder, withIntermediateDirectories: true)
      let u = disk(doc.id)
      if FileManager.default.fileExists(atPath: u.path) {
        let latest = try Project.load(Data(contentsOf: u))
        if doc == baseline { return true }
        if latest != baseline && latest != doc {
          doc.id = UUID()
          doc.title += " · копия"
          issue = "Проект изменился в другом окне. Твои правки сохранены отдельной копией."
        }
      }
      try JSONEncoder().encode(doc).write(
        to: Self.folder.appendingPathComponent(doc.id.uuidString + ".json"), options: .atomic)
      baseline = doc
      stamp = modified(disk(doc.id))
      status = "Сохранено на Mac"
      return true
    } catch {
      status = "Ошибка сохранения"
      issue = error.localizedDescription
      return false
    }
  }
  func open(_ p: Project) {
    doc = (try? Project.load(Data(contentsOf: disk(p.id)))) ?? p
    baseline = doc
    stamp = modified(disk(doc.id))
    prior = []
    future = []
    chosen = nil
    extra = []
    fit()
    home = false
    saveDraft()
  }
  func select(_ n: Int) {
    doc.active = n
    chosen = nil
    extra = []
    fit()
  }
  func board(_ w: Int, _ h: Int) {
    remember()
    doc.boards.append(Sheet(width: w, height: h, paper: "FFFFFF", items: []))
    select(doc.boards.count - 1)
  }
  func read() {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.json]
    if panel.runModal() == .OK, let u = panel.url {
      do {
        var p = try Project.load(Data(contentsOf: u))
        p.id = UUID()
        open(p)
      } catch { issue = "Выбери проект Forma или файл .forma.json из плагина Forma Studio Bridge." }
    }
  }
  @State var individual: UUID?
  @State var folderInput = ""
  func deleteSelected() {
    let ids = selected
    guard page.items.contains(where:{ ids.contains($0.id) && $0.locked != true }) else { return }
    remember()
    page.items.removeAll { ids.contains($0.id) && $0.locked != true }
    chosen = nil
    extra.removeAll()
    individual = nil
  }
  var selected: Set<UUID> {
    guard let i = idx else { return [] }
    let a = page.items[i]
    let roots = page.items.filter { $0.id == a.id || extra.contains($0.id) }
    return Set(
      page.items.filter { candidate in
        roots.contains { root in
          candidate.id == root.id
            || (individual != root.id
              && ((root.group != nil && candidate.group == root.group)
                || candidate.belongs(root.path)))
        }
      }.map { $0.id })
  }
  func choose(_ a: Layer, single: Bool = false) {
    individual = single ? a.id : nil
    if NSEvent.modifierFlags.contains(.shift), chosen != nil, chosen != a.id {
      if extra.contains(a.id) { extra.remove(a.id) } else { extra.insert(a.id) }
    } else {
      chosen = a.id
      extra = []
    }
  }
  func group(_ link: Bool) {
    guard let i = idx else { return }
    let ids = selected
    let path = page.items[i].path
    if page.items.contains(where: {
      $0.locked == true && (ids.contains($0.id) || (!link && $0.belongs(path)))
    }) {
      issue = "Сначала сними закрепление слоёв."
      return
    }
    var root = "Группа 1"
    var n = 1
    while page.items.contains(where: { $0.belongs(root) }) {
      n += 1
      root = "Группа " + String(n)
    }
    if link
      && page.items.contains(where: {
        ids.contains($0.id) && $0.path.split(separator: "/").count >= 8
      })
    {
      issue = "Можно вложить до 8 групп."
      return
    }
    remember()
    for j in page.items.indices {
      let a = page.items[j]
      if link ? ids.contains(a.id) : (path.isEmpty ? ids.contains(a.id) : a.belongs(path)) {
        page.items[j].group = nil
        page.items[j].folder =
          link
          ? root + (a.path.isEmpty ? "" : "/" + a.path)
          : a.path.split(separator: "/").dropFirst().joined(separator: "/")
        if page.items[j].path.isEmpty { page.items[j].isMask = false }
      }
    }
    individual = nil
    extra = []
  }
  func layerOptions(_ i: Int, _ a: Layer) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      TextField(
        "Имя слоя",
        text: Binding(get: { a.layerName ?? "" }, set: { field(i, \.layerName).wrappedValue = $0 })
      ).textFieldStyle(.roundedBorder)
      HStack {
        Toggle(
          "Скрыть",
          isOn: Binding(get: { a.hidden ?? false }, set: { field(i, \.hidden).wrappedValue = $0 }))
        Toggle(
          "Закрепить",
          isOn: Binding(get: { a.locked ?? false }, set: { field(i, \.locked).wrappedValue = $0 }))
      }
      HStack {
        TextField("Группа / Подгруппа", text: $folderInput).textFieldStyle(.roundedBorder)
        Button("Задать") {
          let parts = folderInput.split(separator: "/").map {
            $0.trimmingCharacters(in: .whitespaces)
          }.filter { !$0.isEmpty }
          guard parts.count <= 8 else {
            issue = "Можно вложить до 8 групп."
            return
          }
          remember()
          page.items[i].folder = parts.joined(separator: "/")
          page.items[i].group = nil
          if parts.isEmpty { page.items[i].isMask = false }
          individual = nil
          extra = []
        }
      }.disabled(a.locked == true).onAppear { folderInput = a.path }.onChange(of: a.path) {
        folderInput = a.path
      }
      if a.maskEligible {
        Toggle(
          "Маска группы",
          isOn: Binding(get: { a.isMask ?? false }, set: { field(i, \.isMask).wrappedValue = $0 })
        ).disabled(a.path.isEmpty || a.locked == true)
        if a.path.isEmpty {
          Text("Для маски сначала задай группу.").font(.caption).foregroundStyle(.secondary)
        }
      }
    }.id(a.id)
  }
  func importPhoto() {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.png, .jpeg, .svg, .heic, .tiff]
    guard panel.runModal() == .OK, let url = panel.url else { return }
    do {
      let bytes = try Data(contentsOf: url)
      guard let image = NSImage(data: bytes), image.size.width > 0, image.size.height > 0 else {
        throw CocoaError(.fileReadCorruptFile)
      }
      let scale = min(page.W, page.H) * 0.75 / max(image.size.width, image.size.height)
      let a = Layer(
        kind: "I", label: url.lastPathComponent, x: page.W / 2, y: page.H / 2,
        w: max(1, image.size.width * scale),
        h: max(1, image.size.height * scale), data: bytes)
      remember()
      page.items.append(a)
      chosen = a.id
      extra = []
      fit()
    } catch { issue = "Не удалось импортировать изображение. " + error.localizedDescription }
  }

  @State var chosen: UUID?
  @State var prior = [Project]()
  @State var origin: Sheet?
  @State var issue = ""
  var idx: Int? { page.items.firstIndex { $0.id == chosen } }
  func remember() {
    future.removeAll()
    prior = Array(prior.suffix(79)) + [doc]
  }
  func add(_ kind: String) {
    remember()
    var a = Layer(
      kind: kind, label: kind == "T" ? "Текст" : "", x: page.W / 2, y: page.H / 2,
      w: min(450, page.W / 2), h: min(450, page.H / 2), size: min(90, page.W / 6), ink: "4149ED")
    if kind == "V" {
      a.curves = [[[0, 1, 0, 0, 0, -0.7], [0.5, 0, -0.25, 0, 0.25, 0], [1, 1, 0, -0.7, 0, 0]]]
    }
    page.items.append(a)
    chosen = a.id
    extra = []
    fit()
  }
  func exportAllImages(_ format: String) {
    let panel = NSOpenPanel()
    panel.canChooseDirectories = true
    panel.canChooseFiles = false
    panel.canCreateDirectories = true
    panel.prompt = "Экспортировать"
    guard panel.runModal() == .OK, let parent = panel.url else { return }
    let folder = parent.appendingPathComponent("Forma " + format.uppercased() + " " + UUID().uuidString.prefix(8),isDirectory:true)
    do {
      try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:false)
      for (index,sheet) in doc.boards.enumerated() {
        let name = (sheet.screenName ?? "Область").prefix(48).replacingOccurrences(of:"/",with:"-").replacingOccurrences(of:":",with:"-")
        let file = folder.appendingPathComponent(String(format:"%02d-",index+1) + name + "." + format)
        try autoreleasepool { try designBytes([sheet],format).write(to:file,options:.atomic) }
      }
      NSWorkspace.shared.activateFileViewerSelecting([folder])
    } catch { issue = error.localizedDescription }
  }
  func exportDesign(_ format:String, all:Bool = false) {
    let panel = NSSavePanel()
    panel.allowedContentTypes = [format == "jpeg" ? .jpeg : format == "pdf" ? .pdf : .png]
    panel.nameFieldStringValue = doc.title.replacingOccurrences(of:"/",with:"-") + "." + format
    if panel.runModal() == .OK, let url = panel.url {
      do { try designBytes(all ? doc.boards : [page],format).write(to:url,options:.atomic) }
      catch { issue = error.localizedDescription }
    }
  }
  func write(_ image: Bool) {
    let p = NSSavePanel()
    p.allowedContentTypes = image ? [.png] : [.json]
    p.nameFieldStringValue = image ? "Forma.png" : doc.title.replacingOccurrences(of:"/",with:"-") + ".forma.json"
    if p.runModal() == .OK, let u = p.url {
      do {
        let d = try image ? png(page) : JSONEncoder().encode(doc)
        try d.write(to: u, options: .atomic)
      } catch { issue = error.localizedDescription }
    }
  }

  func metric(
    _ title: String, _ i: Int, _ key: WritableKeyPath<Layer, Double?>, _ fallback: Double,
    _ range: ClosedRange<Double>
  ) -> some View {
    let value = field(i, key)
    return VStack(spacing: 2) {
      HStack {
        Text(title)
        Spacer()
        Text((value.wrappedValue ?? fallback).formatted(.number.precision(.fractionLength(1))))
          .monospacedDigit().foregroundStyle(.secondary)
      }
      Slider(
        value: Binding(get: { value.wrappedValue ?? fallback }, set: { value.wrappedValue = $0 }),
        in: range
      ).controlSize(.small)
    }
  }
  func dimension(_ title: String, _ key: WritableKeyPath<Sheet, Int?>, _ fallback: Int) -> some View
  {
    HStack {
      Text(title)
      TextField(
        title,
        value: Binding(
          get: { page[keyPath: key] ?? fallback },
          set: { v in
            remember()
            page[keyPath: key] = min(8192, max(16, v))
          }), format: .number.grouping(.never)
      ).textFieldStyle(.roundedBorder)
    }
  }
  func field<V>(_ i: Int, _ key: WritableKeyPath<Layer, V>) -> Binding<V> {
    let a = page.items[i]
    return Binding(
      get: { page.items.first { $0.id == a.id }?[keyPath: key] ?? a[keyPath: key] },
      set: { v in
        if let j = page.items.firstIndex(where: { $0.id == a.id }) {
          remember()
          page.items[j][keyPath: key] = v
        }
      })
  }
  func colors(_ i: Int?) -> some View {
    HStack(spacing: 4) {
      ForEach(palette, id: \.self) { c in
        Button {
          remember()
          if let i { page.items[i].ink = c } else { page.paper = c }
        } label: {
          Circle().fill(shade(c)).frame(width: 19, height: 19).overlay(
            Circle().stroke(.gray.opacity(0.4))
          ).padding(1).overlay(
            Circle().stroke(
              (i.map { page.items[$0].ink } ?? page.paper) == c ? Color.accentColor : .clear,
              lineWidth: 2))
        }.buttonStyle(.plain).help("#" + c)
      }
    }
  }
  @State var nodeIndex = 0
  @State var contourIndex = 0
  func nodeControls(_ i: Int, _ a: Layer) -> some View {
    let paths = a.curves ?? []
    let ci = paths.indices.contains(contourIndex) ? contourIndex : 0
    let points = paths[ci]
    let ni = points.indices.contains(nodeIndex) ? nodeIndex : 0
    return VStack {
      Picker("Контур", selection: $contourIndex) {
        ForEach(paths.indices, id: \.self) { n in Text(String(n + 1)).tag(n) }
      }
      Picker("Узел", selection: $nodeIndex) {
        ForEach(points.indices, id: \.self) { n in Text(String(n + 1)).tag(n) }
      }
      ForEach(0..<6, id: \.self) { axis in
        HStack {
          Text(["X", "Y", "Вход X", "Вход Y", "Выход X", "Выход Y"][axis])
          TextField(
            "пикс.",
            value: Binding(
              get: { points[ni][axis] * (axis % 2 == 0 ? a.w : a.h) },
              set: { (v: Double) in
                guard let j = page.items.firstIndex(where: { $0.id == a.id }) else { return }
                var next = paths
                next[ci][ni][axis] = min(100, max(-100, v / (axis % 2 == 0 ? a.w : a.h)))
                remember()
                page.items[j].curves = next
              }), format: .number.precision(.fractionLength(0...2)))
        }
      }
      Button("Добавить узел") {
        var next = paths
        let b = points[(ni + 1) % points.count]
        next[ci].insert(
          [(points[ni][0] + b[0]) / 2, (points[ni][1] + b[1]) / 2, 0, 0, 0, 0], at: ni + 1)
        remember()
        page.items[i].curves = next
        nodeIndex = ni + 1
      }
      Button("Удалить узел") {
        var next = paths
        next[ci].remove(at: ni)
        remember()
        page.items[i].curves = next
        nodeIndex = 0
      }.disabled(points.count <= 2)
    }
  }
  func flag(_ label: String, _ i: Int, _ key: WritableKeyPath<Layer, Bool?>) -> some View {
    let b = field(i, key)
    return Toggle(
      label, isOn: Binding(get: { b.wrappedValue ?? false }, set: { b.wrappedValue = $0 }))
  }
  func effects(_ i: Int, _ a: Layer) -> some View {
    VStack(alignment: .leading, spacing: 9) {
      if a.kind == "V" && a.validCurves {
        DisclosureGroup("Узлы Безье") { nodeControls(i, a) }
        flag("Открытый контур", i, \.openPath)
      }
      if a.kind != "T" && a.kind != "I" {
        DisclosureGroup("Обводка и фактура") {
          flag("Без заливки", i, \.noFill)
          metric("Толщина", i, \.line, 0, 0...80)
          ColorPicker(
            "Обводка",
            selection: Binding(
              get: { shade(a.stroke ?? "212323") },
              set: { field(i, \.stroke).wrappedValue = hex($0) }), supportsOpacity: false)
          flag("Пунктир", i, \.dashed)
          metric("Внутренняя тень", i, \.inner, 0, 0...80)
          metric("Зерно", i, \.grain, 0, 0...1)
        }
      }
      Divider()
      Text("Эффекты").font(.headline)
      metric("Размытие слоя", i, \.softness, 0, 0...50)
      if ["V","R","O"].contains(a.kind) { metric("Размытие фона", i, \.glass, 0, 0...60) }
      metric("Тень · радиус", i, \.blur, 0, 0...100)
      if (a.blur ?? 0) > 0 {
        ColorPicker("Цвет тени", selection:Binding(get:{shade(a.shadowInk ?? "000000")},set:{field(i, \.shadowInk).wrappedValue = hex($0)}),supportsOpacity:false)
        metric("Непрозрачность тени", i, \.shadowOpacity, 0.32, 0...1)
        metric("Смещение X", i, \.shadowX, 0, -500...500)
        metric("Смещение Y", i, \.shadowY, (a.blur ?? 0)/2, -500...500)
      }
      DisclosureGroup("Свет и наложение") {
        Picker("Режим", selection: field(i, \.blend)) {
          Text("Обычный").tag(nil as String?)
          Text("Умножение").tag(Optional("multiply"))
          Text("Экран").tag(Optional("screen"))
          Text("Перекрытие").tag(Optional("overlay"))
          Text("Разница").tag(Optional("difference"))
        }
        metric("Вторая тень", i, \.secondShadow, 0, 0...100)

        metric("Свечение", i, \.light, 0, 0...80)
        ColorPicker(
          "Цвет свечения",
          selection: Binding(
            get: { shade(a.glow ?? a.ink) }, set: { field(i, \.glow).wrappedValue = hex($0) }),
          supportsOpacity: false)
      }
    }
  }
  var pair: [Layer] { page.items.filter { selected.contains($0.id) && $0.geometric } }
  func combine(_ op: String) {
    let layers = pair
    guard layers.count == 2, let out = layers[0].combined(layers[1], op) else {
      issue = "Нет результата. Проверь пересечение фигур."
      return
    }
    remember()
    page.items.removeAll { $0.id == layers[0].id }
    if let j = page.items.firstIndex(where: { $0.id == layers[1].id }) { page.items[j] = out }
    chosen = out.id
    individual = out.id
    extra = []
  }
  var inspector: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        if idx == nil {
        Text("Монтажная область").font(.headline)
        HStack {
          dimension("Ш", \.width, 1080)
          dimension("В", \.height, 1350)
        }.id(doc.active)
        }
        if idx == nil { workspaceControls; photoShelf }
        Divider()
        HStack {
          Text("Свойства").font(.headline)
          Spacer()
          if idx != nil {
            Button(action:deleteSelected) { Label("Удалить", systemImage:"trash") }
              .disabled(!page.items.contains { selected.contains($0.id) && $0.locked != true })
              .help("Удалить незаблокированные слои (Delete)")
          }
        }
        if let i = idx {
          let a = page.items[i]
          if selected.count == 2 && pair.count == 2 {
            Menu("Две фигуры") {
              ForEach(["Объединить", "Вычесть верхнюю", "Пересечение", "Исключить"], id: \.self) {
                op in Button(op) { combine(op) }
              }
            }
          }
          DisclosureGroup("Имя, группа и видимость") { layerOptions(i, a) }.id(a.id)
          if a.locked != true {
            if a.kind == "I" { photoTools(i,a) }
            if a.kind == "T" {
              typeControls(i, a)
            } else {
              Text("Ширина · \(Int(a.w))")
              Slider(value: field(i, \.w), in: 1...max(2000, page.W, page.H, a.w, a.h))
              Text("Высота · \(Int(a.h))")
              Slider(value: field(i, \.h), in: 1...max(2000, page.W, page.H, a.w, a.h))
            }
            if a.kind != "I" && a.isMask != true {
              ColorPicker(
                "Заливка",
                selection: Binding(
                  get: { shade(a.ink) }, set: { field(i, \.ink).wrappedValue = hex($0) }),
                supportsOpacity: false)
              Toggle(
                "Градиент",
                isOn: Binding(
                  get: { a.endInk != nil },
                  set: { field(i, \.endInk).wrappedValue = $0 ? "FFBBD0" : nil }))
              if let end = a.endInk {
                flag("Радиальный", i, \.radial)
                Toggle(
                  "Третий цвет",
                  isOn: Binding(
                    get: { a.midInk != nil },
                    set: { field(i, \.midInk).wrappedValue = $0 ? "FFA830" : nil }))
                if let mid = a.midInk {
                  ColorPicker(
                    "Середина",
                    selection: Binding(
                      get: { shade(mid) }, set: { field(i, \.midInk).wrappedValue = hex($0) }),
                    supportsOpacity: false)
                }

                ColorPicker(
                  "Второй цвет",
                  selection: Binding(
                    get: { shade(end) }, set: { field(i, \.endInk).wrappedValue = hex($0) }),
                  supportsOpacity: false)
              }
              colors(i)
            }
            if a.isMask != true { effects(i, a) }
            metric("Поворот, °", i, \.angle, 0, -180...180)
            if a.isMask != true {
              metric("Непрозрачность", i, \.alpha, 1, 0...1)

            }
            if a.kind == "R" { metric("Скругление", i, \.radius, 0, 0...min(a.w, a.h) / 2) }
            Divider()
            if a.isMask != true && a.locked != true { layoutControls(i,a) }
            Button("Дублировать") {
              var b = a
              b.id = UUID()
              b.component = nil
              b.group = nil
              b.isMask = false
              extra = []
              b.x += 36
              b.y += 36
              remember()
              page.items.insert(b, at: i + 1)
              chosen = b.id
            }.keyboardShortcut("d")
            HStack {
              Button("Выше") {
                remember()
                page.items.swapAt(i, i + 1)
              }.disabled(i + 1 >= page.items.count)
              Button("Ниже") {
                remember()
                page.items.swapAt(i, i - 1)
              }.disabled(i == 0)
            }

          }
        } else {
          Text("Выбери слой на холсте или в списке слева.").foregroundStyle(.secondary)
        }
        Divider()
        if idx != nil { workspaceControls; photoShelf; dimension("Ширина", \.width, 1080); dimension("Высота", \.height, 1350) }
        ColorPicker(
          "Фон области",
          selection: Binding(
            get: { shade(page.paper) },
            set: {
              remember()
              page.paper = hex($0)
            }), supportsOpacity: false)
        colors(nil)
        Spacer()
      }.padding()
    }.frame(width: 274).formaPane()
  }

  func drag(_ a: Layer, _ k: Double, _ sx: Double = 0, _ sy: Double = 0) -> some Gesture {
    DragGesture(minimumDistance: 2, coordinateSpace: .global).onChanged { v in
      if origin == nil {
        origin = page
        remember()
        if !selected.contains(a.id) {
          extra = []
          chosen = a.id
          individual = nil
        }
      }
      guard let start = origin, let b = start.items.first(where: { $0.id == a.id }),
        let j = page.items.firstIndex(where: { $0.id == a.id })
      else { return }
      let dx = v.translation.width / k
      let dy = v.translation.height / k
      if sx == 0 {
        let ids = selected
        let other = start.items.filter { !ids.contains($0.id) && $0.visible }
        let x = b.x + dx
        let y = b.y + dy
        gx = guides && !NSEvent.modifierFlags.contains(.option) ? workspaceSnap(x,true,other,k) : x
        gy = guides && !NSEvent.modifierFlags.contains(.option) ? workspaceSnap(y,false,other,k) : y
        if gx == x { gx = nil }
        if gy == y { gy = nil }
        var next = start
        for n in start.items.indices
        where ids.contains(start.items[n].id) && start.items[n].locked != true {
          next.items[n].x += (gx ?? x) - b.x
          next.items[n].y += (gy ?? y) - b.y
        }
        page = next
      } else if b.kind == "T" {
        page.items[j].size = min(500, max(10, b.size + sy * dy))
      } else {
        page.items[j] = resized(b, sx, sy, dx, dy)
      }
    }.onEnded { _ in
      origin = nil
      gx = nil
      gy = nil
    }
  }
  func handles(_ a: Layer, _ k: Double) -> some View {
    GeometryReader { g in
      Rectangle().stroke(Color.blue, lineWidth: 1.5 / k).allowsHitTesting(false)
      ForEach(0..<4, id: \.self) { n in
        let right = n % 2 == 1
        let bottom = n > 1
        Rectangle().fill(.white).border(Color.blue, width: 1.5 / k)
          .frame(width: 10 / k, height: 10 / k)
          .highPriorityGesture(drag(a, k, right ? 1 : -1, bottom ? 1 : -1))
          .position(x: right ? g.size.width : 0, y: bottom ? g.size.height : 0)
      }
    }
  }
  func offset(_ n: Int) -> Double {
    func center(_ i: Int) -> Double {
      doc.boards.prefix(i).reduce(0.0) { $0 + $1.W + 180 } + doc.boards[i].W / 2
    }
    return center(n) - center(doc.active)
  }
  var canvas: some View {
    GeometryReader { g in
      let base = max(0.01, min((g.size.width - 90) / page.W, (g.size.height - 130) / page.H))
      let k = base * min(12, max(0.2, zoom * pinch))
      let cx = g.size.width / 2 + pan.width + moving.width
      let cy = g.size.height / 2 + pan.height + moving.height
      ZStack(alignment: .topLeading) {
        Color.clear
        shade(page.paper).frame(width: page.W * k, height: page.H * k).shadow(
          color: .black.opacity(0.15), radius: 12, y: 5
        ).position(x: cx, y: cy)
        Color.clear.contentShape(Rectangle()).onTapGesture { chosen = nil }.gesture(
          DragGesture(coordinateSpace: .global).updating($moving) { v, s, _ in s = v.translation }
            .onEnded { v in
              pan.width += v.translation.width
              pan.height += v.translation.height
            })
        ForEach(doc.boards.indices, id: \.self) { n in
          let b = doc.boards[n]
          let x = cx + offset(n) * k
          if n != doc.active {
            PrintView(page: b).scaleEffect(k).frame(width: b.W * k, height: b.H * k).contentShape(
              Rectangle()
            ).onTapGesture { select(n) }.position(x: x, y: cy).allowsHitTesting(!hand)
          }
          Text("Область \(n+1)   ·   \(Int(b.W)) × \(Int(b.H))").font(.caption.bold())
            .foregroundStyle(.secondary).position(x: x, y: cy - b.H * k / 2 - 16).allowsHitTesting(
              false)
        }
        ForEach(page.items.filter { $0.visible }) { a in
          GlassPiece(a:a,page:page).overlay(
            Rectangle().stroke(selected.contains(a.id) ? Color.blue : .clear, lineWidth: 1 / k)
          ).rotationEffect(.degrees(a.angle ?? 0)).onTapGesture { choose(a) }.gesture(drag(a, k))
            .scaleEffect(k).position(x: cx + (a.x - page.W / 2) * k, y: cy + (a.y - page.H / 2) * k)
            .modifier(
              MaskedLayer(
                masks: page.masks(a),
                offset: CGPoint(x: cx - page.W * k / 2, y: cy - page.H * k / 2), factor: k)
            )
            .allowsHitTesting(!hand && a.locked != true)
        }
        WorkspaceLines(grid:gridMode,columns:gridColumns,step:gridStep,rulers:rulers,k:k)
          .frame(width:page.W*k,height:page.H*k).position(x:cx,y:cy)
        if let x = gx {
          Color.pink.frame(width: 1, height: g.size.height).position(
            x: cx + (x - page.W / 2) * k, y: g.size.height / 2
          ).allowsHitTesting(false)
        }
        if let y = gy {
          Color.pink.frame(width: g.size.width, height: 1).position(
            x: g.size.width / 2, y: cy + (y - page.H / 2) * k
          ).allowsHitTesting(false)
        }
        if let i = idx, !hand, page.items[i].locked != true, page.items[i].hidden != true {
          let a = page.items[i]
          Piece(a: a).hidden().overlay(handles(a, k)).rotationEffect(.degrees(a.angle ?? 0))
            .scaleEffect(k)
            .position(x: cx + (a.x - page.W / 2) * k, y: cy + (a.y - page.H / 2) * k)
        }
      }
      .simultaneousGesture(
        MagnifyGesture().updating($pinch) { v, s, _ in s = v.magnification }.onEnded { v in
          zoom = min(12, max(0.2, zoom * v.magnification))
        }
      )
      .clipped().contentShape(Rectangle())
      .background(CanvasInput(move: { d in pan.width += d.width; pan.height += d.height }, remove: deleteSelected))
      .overlay(alignment: .bottom) {
        HStack(spacing: 12) {
          Button { add("T") } label: { Image(systemName:"textformat") }.help("Текст")
          Button { add("R") } label: { Image(systemName:"rectangle") }.help("Прямоугольник")
          Button { add("O") } label: { Image(systemName:"circle") }.help("Эллипс")
          Button { add("V") } label: { Image(systemName:"pencil.tip") }.help("Контур Безье")
          Button(action:importPhoto) { Image(systemName:"photo") }.help("Изображение").keyboardShortcut("i")
          Divider().frame(height:16)
          Button {
            hand.toggle()
          } label: {
            Image(systemName: hand ? "hand.raised.fill" : "hand.raised")
          }.foregroundStyle(hand ? Color.blue : .primary).help("Перемещать холст")
          Divider().frame(height: 16)
          Button {
            zoom = max(0.2, zoom / 1.25)
          } label: {
            Image(systemName: "minus")
          }
          Text("\(Int((100*k).rounded()))%").monospacedDigit().frame(width: 48)
          Button {
            zoom = min(12, zoom * 1.25)
          } label: {
            Image(systemName: "plus")
          }
          if doc.boards.count > 1 {
            Button {
              let width = doc.boards.reduce(0.0) { $0 + $1.W + 180 } - 180
              let height = doc.boards.map { $0.H }.max() ?? page.H
              let ratio = min((g.size.width - 70) / width, (g.size.height - 130) / height)
              zoom = min(12, max(0.2, ratio / base))
              pan = CGSize(
                width: -(offset(0) - doc.boards[0].W / 2 + width / 2) * zoom * base, height: 0)
            } label: {
              Image(systemName: "rectangle.grid.1x2")
            }.help("Обзор областей").keyboardShortcut("1")
          }
          Button(action: fit) { Image(systemName: "arrow.up.left.and.arrow.down.right") }.help(
            "Показать весь постер"
          ).keyboardShortcut("0")
        }.buttonStyle(.plain).padding(.horizontal, 20).padding(.vertical, 14)
          .formaDock().padding(.bottom, 14)
      }
    }
  }

  func card(_ project: Project) -> some View {
    let b = project.boards[project.active]
    return Button {
      open(project)
    } label: {
      VStack(alignment: .leading, spacing: 10) {
        GeometryReader { g in
          PrintView(page: b).scaleEffect(min((g.size.width - 30) / b.W, 150 / b.H)).position(
            x: g.size.width / 2, y: 95)
        }.frame(height: 190).background(
          Color.gray.opacity(0.13), in: RoundedRectangle(cornerRadius: 14))
        Text(project.title).bold().lineLimit(1)
        Text("Областей: \(project.boards.count)   ·   \(Int(b.W)) × \(Int(b.H))").font(.caption)
          .foregroundStyle(.secondary)
      }
    }.buttonStyle(.plain)
  }
  var dashboard: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 26) {
        HStack {
          Image(nsImage: NSApplication.shared.applicationIconImage).resizable().frame(width: 38, height: 38)
          Text("Forma").font(.title2.weight(.semibold))
          Spacer()
          Button("Импорт проекта / Figma", action: read).keyboardShortcut("o")
          Button("Новый проект") {
            open(
              Project(
                title: "Проект \(library.count+1)", boards: [Sheet(paper: "FFFFFF", items: [])]))
          }.buttonStyle(.borderedProminent).keyboardShortcut("n")
        }.controlSize(.large)
        Divider()
        HStack {
          Text(trashView ? "Корзина" : "Мои проекты").font(.largeTitle.bold())
          TextField("Найти проект",text:$projectQuery).frame(maxWidth:250)
          Button(trashView ? "К проектам" : "Корзина"){trashView.toggle()}
        }
        if library.isEmpty {
          Text("Начни с чистого листа или открой пример ORBIT.").foregroundStyle(.secondary)
        }
        LazyVGrid(
          columns: [GridItem(.adaptive(minimum: 220, maximum: 320), spacing: 22)],
          alignment: .leading, spacing: 28
        ) {
          ForEach(library.filter { ($0.archived == true) == trashView && (projectQuery.isEmpty || $0.title.localizedCaseInsensitiveContains(projectQuery)) }) { project in
            VStack {
              card(project).disabled(trashView)
              HStack {
                if let date = modified(disk(project.id)) { Text(date,style:.date).font(.caption) }
                Spacer()
                Menu {
                  Button(trashView ? "Восстановить" : "Удалить проект"){
                    do {
                      let file=disk(project.id)
                      var latest=try Project.load(Data(contentsOf:file))
                      latest.archived = !trashView
                      try JSONEncoder().encode(latest).write(to:file,options:.atomic)
                      refresh()
                    } catch {issue=error.localizedDescription}
                  }
                } label:{Image(systemName:"ellipsis")}.fixedSize()
              }
            }
          }
          card(Project(title: "ORBIT · Новый из шаблона", boards: [Sheet()]))
          if FileManager.default.fileExists(atPath: Self.draft.path) {
            Button("Открыть копию черновика 0.2") {
              do {
                var p = try Project.load(Data(contentsOf: Self.draft))
                p.title = "Черновик 0.2"
                p.id = UUID()
                open(p)
              } catch { issue = error.localizedDescription }
            }
          }
        }
      }.padding(42)
    }
  }
  var workspace: some View {
    VStack(spacing: 10) {
      HStack {
        Button {
          if saveDraft() {
            refresh()
            home = true
          }
        } label: {
          Label("Проекты", systemImage: "square.grid.2x2")
        }
        TextField("Название проекта", text: $doc.title).textFieldStyle(.plain).font(.headline)
          .frame(maxWidth: 200)
        Button { write(false) } label: { Image(systemName:"doc.on.doc") }.help("Сохранить копию").keyboardShortcut("s")
        Button(action: undo) { Image(systemName: "arrow.uturn.backward") }.help("Отменить")
          .disabled(prior.isEmpty).keyboardShortcut("z")
        Button(action: redo) { Image(systemName: "arrow.uturn.forward") }.disabled(future.isEmpty)
          .keyboardShortcut("z", modifiers: [.command, .shift]).help("Повторить")
        Spacer()
        Text("\(Int(page.W)) × \(Int(page.H))").foregroundStyle(.secondary)
        Button {
          assistant = true
        } label: {
          Label("AI Studio", systemImage: "sparkles")
        }.keyboardShortcut("j")
        Menu("Экспорт") {
          Button("Для Figma · все области") { write(false) }
          Button("Показать плагин Figma") {
            if let zip = Bundle.main.url(forResource:"FormaStudioBridge",withExtension:"zip") {
              NSWorkspace.shared.activateFileViewerSelecting([zip])
            }
          }
          Divider()
          Button("PNG") { exportDesign("png") }
          Button("JPEG") { exportDesign("jpeg") }
          Button("PNG · все области") { exportAllImages("png") }
          Button("JPEG · все области") { exportAllImages("jpeg") }
          Button("PDF · текущая область") { exportDesign("pdf") }
          Button("PDF · все области") { exportDesign("pdf",all:true) }
        }.fixedSize()
      }.buttonStyle(.borderless).padding(.horizontal,18).padding(.vertical,12).formaPane()

      HStack(spacing: 0) {
        VStack(alignment: .leading, spacing: 12) {
          VStack(alignment:.leading,spacing:13) {
        Button { siteOpen = true; assetsOpen = false; brandsOpen = false; checkingDesign = false; slidesOpen = true } label: { Label("Сайт и прототип", systemImage:"cursorarrow.click.2") }
        Button { assetsOpen = true; brandsOpen = false; checkingDesign = false; slidesOpen = true } label: { Label("Элементы", systemImage:"square.grid.2x2") }
        Button { assetsOpen = false; brandsOpen = true; checkingDesign = false; slidesOpen = true } label: { Label("Бренды", systemImage:"swatchpalette") }
        Button { assetsOpen = false; brandsOpen = false; checkingDesign = false; slidesOpen = true } label: { Label("Презентация", systemImage:"rectangle.on.rectangle") }
        Button { assetsOpen = false; brandsOpen = false; checkingDesign = true; slidesOpen = true } label: { Label("Проверить макет", systemImage:"checkmark.circle") }
          }.buttonStyle(.plain).font(.system(size:13,weight:.medium))
          Divider()
          HStack {
            Text("Области").font(.headline)
            Spacer()
            Menu {
              Button("Как текущая") { board(Int(page.W), Int(page.H)) }
              Button("Квадрат · 1080 × 1080") { board(1080, 1080) }
              Button("История · 1080 × 1920") { board(1080, 1920) }
              Button("Экран · 1440 × 900") { board(1440, 900) }
            } label: {
              Image(systemName: "plus")
            }.fixedSize().help("Добавить область")
          }
          ScrollView {
            ForEach(doc.boards.indices, id: \.self) { n in
              Button {
                select(n)
              } label: {
                HStack {
                  Image(systemName: "rectangle.dashed")
                  Text(doc.boards[n].screenName ?? "Область \(n+1)").lineLimit(1)
                  Spacer()
                  if n == doc.active { Image(systemName: "checkmark").foregroundStyle(.blue) }
                }.padding(6)
              }.buttonStyle(.plain)
            }
          }.frame(height: min(112, CGFloat(doc.boards.count) * 32))
          Divider()
          HStack {
            Text("Слои").font(.headline)
            Spacer()
            if idx != nil && selected.count > 1 {
              Button("Сгруппировать") { group(true) }.keyboardShortcut("g")
            }
          }
          if let i = idx, page.items[i].group != nil || !page.items[i].path.isEmpty {
            if let root = page.items[i].path.split(separator: "/").first {
              Menu("Копировать группу") {
                Button("Связанная копия группы") { copyFamily(String(root),linked:true) }
                Button("Новый вариант группы") { copyFamily(String(root),linked:false) }
              }
            }
            Button("Разгруппировать") { group(false) }
          }
          Text("⇧ + клик для выбора слоёв").font(.caption).foregroundStyle(.secondary)
          ScrollView {
            ForEach(page.items.reversed()) { a in
              Button {
                choose(a, single: true)
              } label: {
                HStack {
                  Image(
                    systemName: a.hidden == true
                      ? "eye.slash"
                      : a.locked == true
                        ? "lock" : a.isMask == true ? "circle.lefthalf.filled" : a.symbol
                  ).frame(width: 16)
                  VStack(alignment: .leading) {
                    if !a.path.isEmpty {
                      Text(a.path).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Text(a.name).lineLimit(1)
                  }
                  Spacer()
                }.padding(7).background(
                  selected.contains(a.id) ? Color.blue.opacity(0.18) : Color.clear,
                  in: RoundedRectangle(cornerRadius: 6))
              }.buttonStyle(.plain)
            }
          }
          Text(status).font(.caption).foregroundStyle(.secondary)
        }.padding().frame(width: 218).frame(maxHeight:.infinity).formaPane()
        canvas
        inspector
      }
    }.padding(12).background {
      ZStack {
        Color(nsColor:.windowBackgroundColor)
        LinearGradient(colors:[.blue.opacity(0.12),.clear,.purple.opacity(0.09)], startPoint:.topLeading,endPoint:.bottomTrailing)
      }.ignoresSafeArea()
    }
  }
  var body: some View {
    Group { if fullCanvas { CanvasWorkspace(id:doc.id) } else if home { dashboard } else { workspace } }
      .tint(.blue).frame(minWidth: 980, minHeight: 680)
      .sheet(isPresented:$slidesOpen) {
        SlideEditor(source:doc,site:siteOpen,review:checkingDesign,brands:brandsOpen,assets:assetsOpen,selection:selected.map { $0.uuidString }) { result in
          if let result {
            remember()
            doc = result
            chosen = nil
            extra = []
            fit()
          }
          slidesOpen = false
        }.frame(width:940,height:640).onDisappear { siteOpen = false }
      }
      .sheet(item:$photoSession) { session in
        PhotoEditor(session:session) { bytes,options in
          defer { photoSession = nil }
          guard let bytes,let options,let j = page.items.firstIndex(where:{ $0.id == session.layer.id }),page.items[j] == session.layer else { return }
          remember()
          var a = session.layer
          a.originalPhoto = session.bytes
          a.data = bytes
          a.photoSettings = options
          if let name = session.replacement { a.label = name }
          page.items[j] = a
        }.frame(width:880,height:640)
      }
      .sheet(isPresented: $assistant) {
        DesignAssistant(source: page, focus: selected, keys: $credentials) { candidates, append in
          guard let candidate = candidates.first else { return }
          if append && doc.boards.count + candidates.count > 100 { issue = "В проекте можно сохранить до 100 областей."; return }
          remember()
          if append {
            let first = doc.boards.count
            doc.boards.append(contentsOf:candidates)
            select(first)
          } else {
            page = candidate
            chosen = nil
            extra = []
            fit()
          }
        }
      }
      .onAppear {
        refresh()
        WebBridge.start()
      }
      .onReceive(Timer.publish(every: 1.5, on: .main, in: .common).autoconnect()) { _ in
        if !fullCanvas { reloadIfNeeded() }
      }
      .toolbar {
        if !home {
          Button(fullCanvas ? "К проектам" : "Расширенный холст") {
            if fullCanvas { home=true; fullCanvas=false; refresh() }
            else if saveDraft() { WebBridge.start();fullCanvas=true }
          }
        }
        Button {
          WebBridge.start()
          let suffix = home ? "" : "#" + doc.id.uuidString
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            NSWorkspace.shared.open(URL(string: "http://127.0.0.1:41837/" + suffix)!)
          }
        } label: {
          Label("В браузере", systemImage: "globe")
        }.help("Открыть веб-версию Forma")
      }
      .onChange(of: doc) { if !home && origin == nil { var next = page; next.arrange(); if next != page { page = next }; saveDraft() } }
      .onChange(of: origin) { if origin == nil && !home { var next = page; next.arrange(); if next != page { page = next }; saveDraft() } }
      .alert("Forma", isPresented: Binding(get: { !issue.isEmpty }, set: { _ in issue = "" })) {
        Button("OK") { issue = "" }
      } message: {
        Text(issue)
      }
  }
}
@MainActor enum WebBridge {
  static var child: Process?
  static func start() {
    guard child?.isRunning != true else { return }
    let p = Process()
    p.executableURL = URL(
      fileURLWithPath: Bundle.main.path(forResource: "node-path", ofType: "txt").flatMap { try? String(contentsOfFile: $0, encoding: .utf8) }?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "/opt/homebrew/bin/node")
    p.arguments = [Bundle.main.resourceURL!.appendingPathComponent("bridge.mjs").path]
    p.standardOutput = FileHandle.nullDevice
    p.standardError = FileHandle.nullDevice
    do {
      try p.run()
      child = p
    } catch { NSLog("Forma Web: %@", error.localizedDescription) }
  }
}
@main struct Studio: App {
  init() {
    for url in Bundle.main.urls(forResourcesWithExtension: "ttf", subdirectory: nil) ?? [] {
      CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
    if CommandLine.arguments.contains("--test") {
      var sample = Layer(kind:"T",label:"Проверка",size:64)
      sample.typeStyle = "Title"
      var brand = Project(boards:[Sheet(items:[sample]),Sheet(items:[sample])])
      sample.size = 88
      brand.publishStyle(BrandStyle(sample,"typeStyle","Title"))
      let restoredBrand = try! Project.load(JSONEncoder().encode(brand))
      precondition(restoredBrand.boards[1].items[0].size == 88 && restoredBrand == brand)
      let phone = brand.boards[0].fitted(390,844)
      precondition(phone.W == 390 && phone.H == 844 && phone.items[0].id != sample.id && brand.boards[0].W == 1080)
      print("Screen copy and brand styles OK")
      var card = Layer(kind:"R", label:"", x:100, y:200, w:80, h:50)
      card.folder = "Cards"
      card.flow = "row"
      card.component = UUID()
      var other = card
      other.id = UUID()
      var stack = Sheet(items:[card,other])
      stack.arrange()
      precondition(stack.items[1].x == 196)
      for i in stack.items.indices { stack.items[i].flow = "column"; stack.items[i].gap = 30 }
      stack.arrange()
      precondition(stack.items[1].y == 280 && stack.items[1].x == 100)
      let decodedStack = try! JSONDecoder().decode(Sheet.self,from:JSONEncoder().encode(stack))
      precondition(decodedStack == stack)
      print("Layout and component roundtrip OK")
      let letters = Layer(
        kind: "T", label: "Форма Studio", w: 220, size: 50, family: "Georgia", align: "left",
        wrap: true, runs: [TypeRun(start: 0, end: 5, ink: "FF0000")])
      let layout = LetterLayout(letters)
      precondition(layout.parts.count == 2 && layout.height > 60)
      let outlinedLetters = letters.vector(layout.parts["FF0000"]!, "Test")
      precondition(outlinedLetters?.validCurves == true)
      print("Type: Cyrillic, spans, wrap, outlines OK")
      if let i = CommandLine.arguments.firstIndex(of: "--verify-project"),
        i + 1 < CommandLine.arguments.count
      {
        let project = try! Project.load(
          Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[i + 1])))
        let b = project.boards[project.active]
        let proof = try! png(b)
        if CommandLine.arguments.contains("--proof") {
          try! proof.write(to: URL(fileURLWithPath: "Tests/Mac-type.png"))
        }
        let bitmap = NSBitmapImageRep(data: proof)!
        precondition(bitmap.pixelsWide == Int(b.W) && bitmap.pixelsHigh == Int(b.H))
        print("Native import and PNG passed", b.items.count, bitmap.pixelsWide, bitmap.pixelsHigh)
      }
      let concepts = try! ConceptEngine().generate("Афиша «Лето»",Sheet(items:[]),["FEDCBA","334455"])
      precondition(concepts.count == 3 && concepts[0].items.contains { $0.label == "Лето" })
      let sampleImage = NSImage(data:try! png(concepts[0]))!
      let swatches = try! ConceptEngine().palette(sampleImage)
      precondition(swatches.count >= 2)
      print("Concepts and reference palette OK")
      try! assistantTests()
      let lower = Layer(kind: "R", label: "", x: 100, y: 100, w: 150, h: 150)
      let upper = Layer(kind: "O", label: "", x: 140, y: 120, w: 100, h: 100)
      let repeated = "🖤 мир мир"
      let range = (repeated as NSString).range(of:"мир",options:.backwards)
      let colored = TypeRun.styled([TypeRun(start:3,end:10,weight:true)],range,"BB3322",false)
      precondition(colored.count == 2 && colored.last?.weight == true && colored.last?.start == 7 && colored.first?.ink == nil)
      precondition(TypeRun.edited(colored,repeated,"!"+repeated)?.last?.start == 8)
      var glass = upper
      glass.glass = 12
      glass.blur = 9
      glass.shadowInk = "FF1133"
      glass.shadowX = -12
      glass.shadowOpacity = 0.6
      let glassPNG = try! png(Sheet(width:200,height:200,paper:"FFFFFF",items:[lower,glass]))
      precondition(!glassPNG.isEmpty)
      print("Selection and glass PNG OK")
      for op in ["Объединить", "Вычесть верхнюю", "Пересечение", "Исключить"] {
        let out = lower.combined(upper, op)!
        precondition(
          out.validCurves
            && out.absolutePath.contains(CGPoint(x: 140, y: 120), eoFill: true)
              == (["Объединить", "Пересечение"].contains(op))
        )
      }
      print("Native Boolean operations OK")
      let v = Layer(
        kind: "V", label: "", x: 100, y: 100, w: 150, h: 150, ink: "FF0000", endInk: "00FF00",
        curves: [[[0, 1, 0, 0, 0, 0], [0.5, 0, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0]]], radial: true,
        line: 4)
      let vectorBitmap = NSBitmapImageRep(
        data: try! png(Sheet(width: 200, height: 200, paper: "FFFFFF", items: [v])))!
      precondition(
        vectorBitmap.colorAt(x: 100, y: 100)!.blueComponent < 0.1
          && vectorBitmap.colorAt(x: 4, y: 4)!.blueComponent > 0.9)
      print("Vector import, radial gradient and PNG passed")
      var shape = Layer(
        kind: "R", label: "", x: 100, y: 100, w: 190, h: 190, ink: "000000", folder: "A/B")
      let mask = Layer(
        kind: "O", label: "", x: 100, y: 100, w: 80, h: 80, folder: "A", isMask: true)
      var test = Sheet(width: 200, height: 200, paper: "FFFFFF", items: [shape, mask])
      let image = NSBitmapImageRep(data: try! png(test))!
      precondition(
        image.colorAt(x: 100, y: 100)!.redComponent < 0.1
          && image.colorAt(x: 30, y: 30)!.redComponent > 0.9)
      shape.hidden = true
      test.items[0] = shape
      let hidden = NSBitmapImageRep(data: try! png(test))!
      precondition(hidden.colorAt(x: 100, y: 100)!.redComponent > 0.9)
      print("Nested mask and hidden export OK")
      if let data = try? Data(contentsOf:URL(fileURLWithPath:"Tests/FigmaExample.forma.json")) {
        let imported = try! Project.load(data)
        precondition(imported.boards[0].items.last?.label == "Слово")
        print("Figma JSON Swift decoding OK")
      }
      let jpegData = try! designBytes([test],"jpeg")
      precondition(jpegData.starts(with:[255,216]))
      let pdfBytes = try! designBytes([test,Sheet()],"pdf")
      precondition(CGPDFDocument(CGDataProvider(data:pdfBytes as CFData)!)!.numberOfPages == 2)
      print("JPEG and multipage PDF OK")
      let p = Sheet()
      let a = p.items[0]
      let b = resized(a, -1, 1, 100, 90)
      precondition(b.w == 752 && b.h == 942 && b.x == 596 && b.y == 795)

      let copy = try! JSONDecoder().decode(Sheet.self, from: JSONEncoder().encode(p))
      precondition(copy == p)
      let bitmap = NSBitmapImageRep(data: try! png(copy))!
      precondition(bitmap.pixelsWide == 1080 && bitmap.pixelsHigh == 1350)
      let old =
        #"{"paper":"FFFFFF","items":[{"id":"11111111-1111-1111-1111-111111111111","kind":"T","label":"Привет","x":200,"y":200,"w":450,"h":450,"size":90,"ink":"212323"}]}"#
      var loaded = try! JSONDecoder().decode(Sheet.self, from: Data(old.utf8))
      precondition(loaded.items.first?.label == "Привет")
      loaded.items.append(Layer(kind: "I", label: "Poster", w: 1080, h: 1350, data: try! png(copy)))
      let restored = try! JSONDecoder().decode(Sheet.self, from: JSONEncoder().encode(loaded))
      precondition(restored == loaded)
      let output = NSBitmapImageRep(data: try! png(restored))!
      precondition(output.colorAt(x: 540, y: 500)!.greenComponent < 0.5)
      print("Legacy, resize, embedded image and export OK")
      print(bitmap.colorAt(x: 540, y: 500)!, bitmap.colorAt(x: 10, y: 10)!)
      let legacy = try! Project.load(Data(old.utf8))
      precondition(legacy.boards[0].W == 1080)
      var rect = Layer(kind: "R", label: "", x: 160, y: 120, w: 130, h: 90)
      rect.angle = 90
      rect.radius = 12
      rect.endInk = "FF0000"
      rect.blur = 4
      rect.alpha = 0.8
      let rotated = resized(rect, 1, 1, 0, 40)
      precondition(abs(rotated.w - 170) < 0.001 && abs(rotated.y - 140) < 0.001)
      let second = Sheet(width: 320, height: 240, items: [rect])
      let project = Project(boards: [p, second], active: 1)
      let check = try! Project.load(JSONEncoder().encode(project))
      precondition(check == project && snap(159, [160, 210], 5) == 160)
      let small = NSBitmapImageRep(data: try! png(check.boards[check.active]))!
      precondition(
        small.pixelsWide == 320 && small.pixelsHigh == 240
          && small.colorAt(x: 160, y: 120)!.greenComponent < 0.6)
      print("Projects, rotated resize, guides, style and active board export OK")
      exit(0)
    }
  }
  @AppStorage("useWebEditor") private var webEditor = !(Locale.preferredLanguages.first ?? "en").hasPrefix("ru")
  var body: some Scene {
    Window("Forma Studio", id: "main") {
      if webEditor { CanvasWorkspace(id:nil).onAppear { WebBridge.start() } }
      else { Editor() }
    }.defaultSize(width: 1150, height: 800)
    .commands { CommandMenu("Editor") {
      Toggle("Web canvas · English / Русский",isOn:$webEditor)
    } }
  }
}
extension Sheet {
  mutating func arrange() {
    let groups = Dictionary(grouping: items.indices.filter { !items[$0].path.isEmpty }) { items[$0].path }
    for indices in groups.values {
      let root = items[indices[0]]
      guard root.crossAlign == nil && root.padding == nil, let flow = root.flow, indices.allSatisfy({
        items[$0].flow == flow && items[$0].locked != true && items[$0].isMask != true
      }) else { continue }
      let row = flow == "row"
      var edge: Double?
      for i in indices where items[i].visible {
        let a = items[i]
        let text = a.kind == "T" ? LetterLayout(a) : nil
        let w = text?.width ?? a.w, h = text?.height ?? a.h
        let angle = (a.angle ?? 0) * Double.pi / 180
        let half = (abs(cos(angle)) * (row ? w : h) + abs(sin(angle)) * (row ? h : w)) / 2
        let center = edge.map { $0 + half } ?? (row ? root.x : root.y)
        items[i].x = row ? center : root.x
        items[i].y = row ? root.y : center
        edge = center + half + (root.gap ?? 16)
      }
    }
  }
}
extension Editor {
  func layoutControls(_ i: Int, _ a: Layer) -> some View {
    let members = page.items.indices.filter { page.items[$0].path == a.path }
    let peers = page.items.indices.filter {
      let q = page.items[$0]
      return q.id != a.id && q.kind == a.kind && q.component == a.component && q.locked != true && q.isMask != true
    }
    func flow(_ value: String?, _ gap: Double) {
      remember()
      for j in members {
        page.items[j].flow = value
        page.items[j].gap = value == nil ? nil : gap
      }
    }
    return VStack(alignment: .leading, spacing: 8) {
      if !a.path.isEmpty && members.count > 1 && members.allSatisfy({ page.items[$0].locked != true && page.items[$0].isMask != true }) {
        Text("Автораскладка").font(.headline)
        HStack {
          Button(a.flow == "row" ? "✓ В ряд" : "В ряд") { flow("row", a.gap ?? 16) }
          Button(a.flow == "column" ? "✓ В столбец" : "В столбец") { flow("column", a.gap ?? 16) }
        }
        if let mode = a.flow {
          Stepper("Интервал, px", value: Binding(get: { a.gap ?? 16 }, set: { flow(mode,$0) }), in: 0...8192)
          TextField("Интервал", value: Binding(get: { a.gap ?? 16 }, set: { flow(mode,min(8192,max(0,$0))) }), format: .number)
          Button("Отключить раскладку") { flow(nil,0) }
        }
        Divider()
      }
      if a.kind != "I" {
      Text("Стили проекта").font(.headline)
      brandControls(i,a,"colorStyle")
      if a.kind == "T" { brandControls(i,a,"typeStyle") }
      Divider()
      }
      Text("Компонент").font(.headline)
      Button("Создать связанную копию") {
        remember()
        var b = a
        b.component = a.component ?? UUID()
        page.items[i].component = b.component
        b.id = UUID()
        b.x += 30
        b.y += 30
        page.items.append(b)
        chosen = b.id
        individual = b.id
        extra = []
      }
      if a.component != nil {
        Text("Копии получат содержимое и оформление этого слоя.").font(.caption)
        Button("Применить к другим (\(peers.count))") {
          remember()
          for j in peers {
            let q = page.items[j]
            var b = a
            b.id = q.id
            b.folder = q.folder
            b.group = q.group
            b.x = q.x
            b.y = q.y
            b.layerName = q.layerName
            b.hidden = q.hidden
            b.flow = q.flow
            b.gap = q.gap
            page.items[j] = b
          }
        }.disabled(peers.isEmpty)
        Button("Отвязать слой") { remember(); page.items[i].component = nil }
      }
    }
  }
}

private extension View {
  func formaPane() -> some View {
    let edge = RoundedRectangle(cornerRadius:22,style:.continuous)
    return self.background(.thinMaterial,in:edge).clipShape(edge)
      .overlay(edge.strokeBorder(.white.opacity(0.32),lineWidth:1).allowsHitTesting(false))
      .shadow(color:.black.opacity(0.055),radius:9,y:4)
  }
  @ViewBuilder func formaDock() -> some View {
    if #available(macOS 26.0, *) {
      self.glassEffect(.regular,in:Capsule())
    } else {
      self.background(.regularMaterial,in:Capsule()).shadow(color:.black.opacity(0.12),radius:9,y:4)
    }
  }
}
