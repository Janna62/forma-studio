import SwiftUI

struct BrandStyle: Codable, Equatable {
  var role, name: String
  var ink, family, align: String?
  var size, tracking, leading, stretch: Double?
  var weight, italic: Bool?

  init(_ a: Layer, _ role: String, _ name: String) {
    self.role = role
    self.name = name
    if role == "colorStyle" { ink = a.ink; return }
    family = a.family
    size = a.size
    align = a.align
    tracking = a.tracking
    leading = a.leading
    stretch = a.stretch
    weight = a.weight
    italic = a.italic
  }
  func apply(_ a: inout Layer) {
    guard a.locked != true else { return }
    if role == "colorStyle", let ink {
      a.colorStyle = name
      a.ink = ink
    } else if role == "typeStyle", a.kind == "T", let size {
      a.typeStyle = name
      a.family = family
      a.size = size
      a.align = align
      a.tracking = tracking
      a.leading = leading
      a.stretch = stretch
      a.weight = weight
      a.italic = italic
    }
  }
}
extension Project {
  mutating func publishStyle(_ style: BrandStyle) {
    styles = (styles ?? []).filter { $0.name != style.name || $0.role != style.role } + [style]
    for b in boards.indices {
      var edited = false
      for j in boards[b].items.indices {
        let a = boards[b].items[j]
        if (style.role == "colorStyle" ? a.colorStyle : a.typeStyle) == style.name && a.locked != true {
          style.apply(&boards[b].items[j])
          edited = true
        }
      }
      if edited && style.role == "typeStyle" { boards[b].arrange() }
    }
  }
}
extension Editor {
  func brandControls(_ i: Int, _ a: Layer, _ role: String) -> some View {
    let color = role == "colorStyle"
    let list = (doc.styles ?? []).filter { $0.role == role }
    let name = (color ? a.colorStyle : a.typeStyle) ?? ""
    let entry = color ? $colorName : $typeName
    let clean = entry.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines)
    return VStack(alignment: .leading,spacing: 8) {
      Picker(color ? "Цвет проекта" : "Стиль текста", selection: Binding(get: {name},set: { v in
        remember()
        if let s = list.first(where: { $0.name == v }) { s.apply(&page.items[i]) }
        else if color { page.items[i].colorStyle = nil }
        else { page.items[i].typeStyle = nil }
      })) {
        Text("Без связи").tag("")
        ForEach(list,id: \.name) { s in
          HStack {
            if let ink = s.ink { Circle().fill(shade(ink)).frame(width:12,height:12) }
            Text(s.name)
          }.tag(s.name)
        }
      }
      if let style = list.first(where: { $0.name == name }) {
        if let ink = style.ink {
          HStack { Circle().fill(shade(ink)).frame(width:16,height:16); Text("#"+ink).font(.caption) }
        }
        Button("Обновить во всём проекте") {
          remember()
          doc.publishStyle(BrandStyle(a,role,name))
        }
        Text("Закреплённые слои не изменятся.").font(.caption)
      }
      DisclosureGroup(color ? "Добавить цвет" : "Добавить стиль текста") {
        TextField("Название",text:entry)
        if list.contains(where: { $0.name == clean }) { Text("Имя занято. Выбери другое.").font(.caption) }
        Button("Сохранить стиль") {
          remember()
          if color { page.items[i].colorStyle = clean } else { page.items[i].typeStyle = clean }
          doc.styles = (doc.styles ?? []) + [BrandStyle(a,role,clean)]
          entry.wrappedValue = ""
        }.disabled(clean.isEmpty || clean.utf16.count > 60 || list.contains(where: { $0.name == clean }))
      }
    }
  }
  func copyFamily(_ path: String, linked: Bool) {
    let members = page.items.filter { $0.belongs(path) }
    guard !members.isEmpty, members.count + page.items.count <= 3000,
      !members.contains(where: { $0.locked == true }) else {
      issue = "Проверь блокировки и лимит в 3000 слоёв."
      return
    }
    var n = 1
    let base = path + (linked ? " · Копия " : " · Вариант ")
    while page.items.contains(where: { $0.belongs(base + String(n)) }) { n += 1 }
    remember()
    var sheet = page
    var copies = [Layer]()
    for j in sheet.items.indices where sheet.items[j].belongs(path) {
      var a = sheet.items[j]
      if linked && a.isMask != true {
        a.component = a.component ?? UUID()
        sheet.items[j].component = a.component
      } else { a.component = nil }
      a.group = nil
      a.id = UUID()
      a.folder = base + String(n) + String(a.path.dropFirst(path.count))
      a.x += 36
      a.y += 36
      copies.append(a)
    }
    sheet.items += copies
    page = sheet
    individual = nil
    extra = []
    chosen = copies.first?.id
  }
}
