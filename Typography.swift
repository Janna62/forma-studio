import CoreText
import SwiftUI

struct TypeRun: Codable, Equatable {
  var start: Int
  var end: Int
  var ink: String?
  var weight, italic: Bool?
}
struct TypeSample: Codable, Identifiable {
  var id = UUID()
  var name: String
  var family: String?
  var size: Double
  var weight, italic: Bool?
  var ink: String
  var tracking, leading: Double?
  var align: String?
  var stretch: Double?
}
struct LetterLayout {
  var parts = [String: Path]()
  var width = 12.0, height = 12.0
  var missing = false
  init(_ a: Layer) {
    let body = NSMutableAttributedString(string: a.label)
    let paragraph = NSMutableParagraphStyle()
    func style(_ weight: Bool, _ italic: Bool) -> NSFont {
      if a.family == "Roboto" {
        let face =
          weight
          ? (italic ? "Roboto-BoldItalic" : "Roboto-Bold")
          : (italic ? "Roboto-Italic" : "Roboto-Regular")
        if let font = NSFont(name: face, size: a.size) { return font }
      }
      var traits = NSFontTraitMask()
      if weight { traits.insert(.boldFontMask) }
      if italic { traits.insert(.italicFontMask) }
      let font = NSFontManager.shared.font(
        withFamily: a.family ?? "Helvetica Neue", traits: traits, weight: weight ? 9 : 5,
        size: a.size)
      return font ?? NSFont(name: a.family ?? "Helvetica Neue", size: a.size)
        ?? NSFont.systemFont(ofSize: a.size, weight: weight ? .bold : .regular)
    }
    body.addAttributes(
      [
        .font: style(a.weight ?? true, a.italic ?? false), .kern: a.tracking ?? 0,
        .paragraphStyle: paragraph,
      ], range: NSRange(location: 0, length: body.length))
    for segment in a.runs ?? []
    where segment.start >= 0 && segment.end <= body.length && segment.end > segment.start {
      let range = NSRange(location: segment.start, length: segment.end - segment.start)
      body.addAttribute(
        .font,
        value: style(segment.weight ?? a.weight ?? true, segment.italic ?? a.italic ?? false),
        range: range)
      if let ink = segment.ink {
        body.addAttribute(NSAttributedString.Key("FormaInk"), value: ink, range: range)
      }
    }
    let sx = max(0.25, min(4, a.stretch ?? 1))
    let arc = (a.arc ?? 0) * Double.pi / 180
    let wave = a.wave ?? 0
    let wrap = a.wrap == true && arc == 0 && wave == 0
    let typesetter = CTTypesetterCreateWithAttributedString(body)
    var lines = [(CTLine, Double)]()
    var start = 0
    for paragraph in a.label.components(separatedBy: "\n") {
      let stop = start + paragraph.utf16.count
      repeat {
        let n =
          wrap
          ? min(max(1, CTTypesetterSuggestLineBreak(typesetter, start, a.w / sx)), stop - start)
          : stop - start
        let line =
          n == 0
          ? CTLineCreateWithAttributedString(NSAttributedString(string: ""))
          : CTTypesetterCreateLine(typesetter, CFRange(location: start, length: n))
        let w =
          CTLineGetTypographicBounds(line, nil, nil, nil) - CTLineGetTrailingWhitespaceWidth(line)
        lines.append((line, max(1, w)))
        start += n
      } while start < stop
      start += 1
    }
    let box = wrap ? a.w / sx : (lines.map { $0.1 }.max() ?? 1)
    let lh = max(1, a.size * 1.15 + (a.leading ?? 0))
    for (row, pair) in lines.enumerated() {
      let (line, w) = pair
      for run in CTLineGetGlyphRuns(line) as! [CTRun] {
        let attrs = CTRunGetAttributes(run) as NSDictionary
        guard let font = attrs[NSAttributedString.Key.font] as? NSFont else { continue }
        let color = attrs[NSAttributedString.Key("FormaInk")] as? String ?? ""
        let baseline = (font.ascender + font.descender) / 2
        for k in 0..<CTRunGetGlyphCount(run) {
          var glyph = CGGlyph()
          var pos = CGPoint.zero
          var adv = CGSize.zero
          let range = CFRange(location: k, length: 1)
          CTRunGetGlyphs(run, range, &glyph)
          CTRunGetPositions(run, range, &pos)
          CTRunGetAdvances(run, range, &adv)
          guard let path = CTFontCreatePathForGlyph(font as CTFont, glyph, nil) else {
            let index = CTRunGetStringRange(run).location
            if index >= 0 && index < body.length
              && !(body.string as NSString).substring(with: NSRange(location: index, length: 1))
                .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
              && CTFontGetSymbolicTraits(font as CTFont).contains(.traitColorGlyphs)
            {
              missing = true
            }
            continue
          }
          let mid = pos.x + adv.width / 2
          let f = mid / w - 0.5
          var x = mid - (a.align == "left" ? box / 2 : a.align == "right" ? w - box / 2 : w / 2)
          var y = (Double(row) - Double(lines.count - 1) / 2) * lh
          var t = 0.0
          if arc != 0 {
            t = arc * f
            x = w / arc * sin(t)
            y += w / arc * ((1 + cos(arc / 2)) / 2 - cos(t))
          } else if wave != 0 {
            y += wave * sin(f * 2 * Double.pi)
            t = atan2(wave * 2 * Double.pi * cos(f * 2 * Double.pi), w)
          }
          let tr = CGAffineTransform(scaleX: sx, y: 1).translatedBy(x: x, y: y).rotated(by: t)
            .translatedBy(x: -adv.width / 2, y: baseline - pos.y).scaledBy(x: 1, y: -1)
          parts[color, default: Path()].addPath(Path(path), transform: tr)
        }
      }
    }
    width = max(12, box * sx)
    height = max(12, lh * Double(lines.count))
    for p in parts.values {
      let r = p.boundingRect
      width = max(width, 2 * max(abs(r.minX), abs(r.maxX)))
      height = max(height, 2 * max(abs(r.minY), abs(r.maxY)))
    }
  }
}
struct LetterView: View {
  let layer: Layer
  let fill: AnyShapeStyle
  var body: some View {
    let layout = LetterLayout(layer)
    if layout.missing || layout.parts.isEmpty {
      Text(verbatim: layer.label).font(.system(size: layer.size)).fixedSize()
    } else {
      ZStack {
        ForEach(layout.parts.keys.sorted(), id: \.self) { key in
          if let path = layout.parts[key] {
            path.offsetBy(dx: layout.width / 2, dy: layout.height / 2).fill(
              key.isEmpty ? fill : AnyShapeStyle(shade(key)))
          }
        }
      }.frame(width: layout.width, height: layout.height).contentShape(Rectangle())
    }
  }
}
extension Editor {
  func outlineLetters(_ a: Layer) {
    let layout = LetterLayout(a)
    let transform = CGAffineTransform(translationX: a.x, y: a.y).rotated(
      by: (a.angle ?? 0) * Double.pi / 180)
    var output = [Layer]()
    for key in layout.parts.keys.sorted() {
      guard let path = layout.parts[key],
        var copy = a.vector(path.applying(transform), "Кривые · " + String(a.label.prefix(18)))
      else { continue }
      copy.label = ""
      copy.runs = nil
      if !key.isEmpty {
        copy.ink = key
        copy.endInk = nil
        copy.midInk = nil
      }
      output.append(copy)
    }
    guard !layout.missing, !output.isEmpty, output.count == layout.parts.count, let index = idx
    else {
      issue = "Не удалось получить все контуры. Выбери другой шрифт."
      return
    }
    remember()
    page.items.replaceSubrange(index...index, with: output)
    chosen = output.first?.id
    extra = []
  }
  func typeControls(_ i: Int, _ a: Layer) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      RangeEditor(value:a.label,edit:{ value in
        guard let j = page.items.firstIndex(where:{$0.id == a.id}) else { return }
        remember()
        page.items[j].runs = TypeRun.edited(page.items[j].runs,page.items[j].label,value)
        page.items[j].label = value
      },select:{ range in highlightLayer = a.id; highlightRange = range })
        .onAppear { highlightLayer = nil }.id(a.id).frame(height:82).accessibilityLabel("Текст")
      Text("Выдели слова в поле выше и выбери цвет.").font(.caption).foregroundStyle(.secondary)
      let valid = highlightLayer == a.id && highlightRange.length > 0 && NSMaxRange(highlightRange) <= a.label.utf16.count
      let apply: (Color,Bool)->Void = { color,accent in
        guard valid, let j = page.items.firstIndex(where:{$0.id == a.id}) else { return }
        let runs = TypeRun.styled(page.items[j].runs ?? [], highlightRange, hex(color), accent)
        guard runs.count <= 512 else { issue = "Достигнут предел в 512 фрагментов."; return }
        remember()
        page.items[j].runs = runs
      }
      ColorPicker("Цвет выделения",selection:Binding(get:{highlightColor},set:{highlightColor = $0; apply($0,false)}),supportsOpacity:false).disabled(!valid)
      HStack {
        Button("Применить цвет") { apply(highlightColor,false) }
        Button("Акцент") { apply(highlightColor,true) }.help("Цвет, жирный шрифт и курсив")
      }.disabled(!valid)
      if a.runs != nil {
        Button("Сбросить акценты") { remember(); page.items[i].runs = nil }
      }
      Picker("Шрифт", selection: field(i, \.family)) {
        Text("Системный").tag(nil as String?)
        ForEach(NSFontManager.shared.availableFontFamilies.sorted(), id: \.self) { f in
          Text(f).font(.custom(f, size: 15)).tag(Optional(f))
        }
      }
      Text("Форма · Aa 09").font(.custom(a.family ?? "Helvetica Neue", size: 22)).lineLimit(1)
      Button("Загрузить шрифт…") {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.font]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        guard
          let list = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor],
          let first = list.first,
          let name = CTFontDescriptorCopyAttribute(first, kCTFontFamilyNameAttribute) as? String
        else {
          issue = "Выбери файл TTF или OTF."
          return
        }
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        field(i, \.family).wrappedValue = name
      }
      HStack {
        Toggle(
          "Жирный",
          isOn: Binding(get: { a.weight ?? true }, set: { field(i, \.weight).wrappedValue = $0 }))
        flag("Курсив", i, \.italic)
      }
      Picker(
        "Выравнивание",
        selection: Binding(
          get: { a.align ?? "center" }, set: { field(i, \.align).wrappedValue = $0 })
      ) {
        Text("Слева").tag("left")
        Text("Центр").tag("center")
        Text("Справа").tag("right")
      }.pickerStyle(.segmented).labelsHidden()
      flag("Перенос строк", i, \.wrap)
      if a.wrap == true {
        Slider(value: field(i, \.w), in: 16...8192)
        Text("Ширина · " + String(Int(a.w)))
      }
      Text("Кегль · " + String(Int(a.size)))
      Slider(value: field(i, \.size), in: 1...500)
      DisclosureGroup("Интервалы и изгиб") {
        metric("Буквы", i, \.tracking, 0, -25...100)
        metric("Строки", i, \.leading, 0, 0...300)
        metric("Растяжение", i, \.stretch, 1, 0.25...4)
        metric("Дуга, °", i, \.arc, 0, -360...360)
        metric("Волна", i, \.wave, 0, -500...500)
        Text("Дуга имеет приоритет над волной. Изгиб отключает перенос.").font(.caption)
        Button("Прямой текст") {
          remember()
          page.items[i].arc = 0
          page.items[i].wave = 0
        }
      }
      DisclosureGroup("Мои стили") {
        TextField("Название стиля", text: $styleTitle)
        Button("Сохранить стиль") {
          var all = samples
          all.append(
            TypeSample(
              name: styleTitle.isEmpty
                ? (a.family ?? "Системный") + " " + String(Int(a.size)) : styleTitle,
              family: a.family, size: a.size, weight: a.weight, italic: a.italic, ink: a.ink,
              tracking: a.tracking, leading: a.leading, align: a.align, stretch: a.stretch))
          typeData = (try? JSONEncoder().encode(Array(all.suffix(60)))) ?? typeData
          styleTitle = ""
        }
        ForEach(samples) { s in
          Button(s.name) {
            var next = a
            next.family = s.family
            next.size = s.size
            next.weight = s.weight
            next.italic = s.italic
            next.ink = s.ink
            next.tracking = s.tracking
            next.leading = s.leading
            next.align = s.align
            next.stretch = s.stretch
            remember()
            page.items[i] = next
          }
        }
      }
      Button("В кривые") { outlineLetters(a) }
    }
  }
}
