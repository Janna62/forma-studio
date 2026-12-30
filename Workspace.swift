import SwiftUI

extension Sheet {
  func fitted(_ width: Int, _ height: Int) -> Sheet {
    var result = self
    let w = Double(width), h = Double(height)
    let scale = min(w/W,h/H)
    result.width = width
    result.height = height
    result.items = items.map { q in
      var a = q
      let full = q.kind == "R" && (q.angle ?? 0) == 0 && q.w == W && q.h == H && q.x == W/2 && q.y == H/2
      a.id = UUID()
      a.x = w/2 + (q.x - W/2)*scale
      a.y = h/2 + (q.y - H/2)*scale
      a.w = full ? w : min(8192,max(1,q.w*scale))
      a.h = full ? h : min(8192,max(1,q.h*scale))
      a.size = min(500,max(1,q.size*scale))
      let dimensions: [WritableKeyPath<Layer, Double?>] = [\.radius,\.gap,\.tracking,\.leading,\.wave,\.line,\.shadowX,\.shadowY,\.blur,\.light,\.softness,\.inner,\.secondShadow,\.glass]
      for key in dimensions {
        if let value = q[keyPath:key] {
          let limit: Double = key == \.wave ? 500 : ([\.line,\.light,\.softness,\.inner,\.secondShadow,\.glass].contains(key) ? 200 : 8192)
          a[keyPath:key] = min(limit,max(-limit,value*scale))
        }
      }
      return a
    }
    result.arrange()
    return result
  }
}
extension Layer {
  var halfBox: CGSize {
    let layout = kind == "T" ? LetterLayout(self) : nil
    let w = layout?.width ?? self.w, h = layout?.height ?? self.h
    let t = (angle ?? 0)*Double.pi/180
    let c = abs(cos(t)), s = abs(sin(t))
    return CGSize(width:(w*c+h*s)/2,height:(h*c+w*s)/2)
  }
}
struct WorkspaceLines: View {
  var grid: Int, columns: Int, step: Int
  var rulers: Bool
  var k: Double
  var body: some View {
    Canvas { ctx, size in
      let w = size.width, h = size.height
      func line(_ x: Double,_ y: Double,_ x2: Double,_ y2: Double) {
        var p = Path()
        p.move(to:CGPoint(x:x,y:y));p.addLine(to:CGPoint(x:x2,y:y2))
        ctx.stroke(p,with:.color(.indigo.opacity(0.38)),lineWidth:1)
      }
      let unit = Double(step)*k
      if grid == 1 && unit >= 4 {
        for x in stride(from:unit,to:w,by:unit) { line(x,0,x,h) }
        for y in stride(from:unit,to:h,by:unit) { line(0,y,w,y) }
      } else if grid == 2 {
        let col = w/Double(columns)
        for i in 0..<columns {
          ctx.fill(Path(CGRect(x:(Double(i)+0.06)*col,y:0,width:col*0.88,height:h)),with:.color(.indigo.opacity(0.13)))
        }
      }
      if rulers {
        let tick = max(1,Int(ceil(60/k/10))*10)
        for horizontal in [true,false] {
          let end = horizontal ? w : h
          ctx.fill(Path(CGRect(x:0,y:0,width:horizontal ? w : 18,height:horizontal ? 18 : h)),with:.color(.white.opacity(0.95)))
          for n in stride(from:tick,through:Int(end/k),by:tick) {
            let v = Double(n)*k
            let label = Text(String(n)).font(.system(size:10,design:.monospaced)).foregroundColor(.black)
            var copy = ctx
            if horizontal { line(v,14,v,18);copy.translateBy(x:v,y:8) }
            else { line(14,v,18,v);copy.translateBy(x:8,y:v);copy.rotate(by:.degrees(-90)) }
            copy.draw(label,at:.zero)
          }
        }
      }
    }.allowsHitTesting(false)
  }
}
extension Editor {
  func workspaceSnap(_ value:Double, _ horizontal:Bool, _ others:[Layer], _ k:Double) -> Double {
    let end = horizontal ? page.W : page.H
    var targets = [0,end/2,end] + others.map { horizontal ? $0.x : $0.y }
    let step = gridMode == 1 ? Double(gridStep) : (gridMode == 2 && horizontal ? end/Double(gridColumns) : 0)
    if step > 0 { targets.append((value/step).rounded()*step) }
    return snap(value,targets,6/k)
  }
  var measure: String? {
    let ids = selected
    let pair = page.items.filter { ids.contains($0.id) && $0.visible }
    guard pair.count == 2 else { return nil }
    let a = pair[0], b = pair[1], u = a.halfBox, v = b.halfBox
    let x = max(0,abs(a.x-b.x)-u.width-v.width)
    let y = max(0,abs(a.y-b.y)-u.height-v.height)
    return "Зазор по X \(Int(x.rounded())) px · по Y \(Int(y.rounded())) px"
  }
  func fitCopy(_ w:Int,_ h:Int) {
    guard doc.boards.count<100 else { issue = "В проекте уже 100 областей.";return }
    let copy = page.fitted(w,h)
    remember()
    doc.boards.append(copy)
    select(doc.boards.count-1)
  }
  var workspaceControls: some View {
    VStack(alignment:.leading,spacing:10) {
      DisclosureGroup("Сетка и направляющие") {
        Toggle("Линейки",isOn:$rulers)
        Toggle("Умная привязка",isOn:$guides)
        Picker("Сетка",selection:$gridMode) {
          Text("Нет").tag(0)
          Text("Модульная").tag(1)
          Text("Колонки").tag(2)
        }
        if gridMode == 1 { Stepper("Шаг \(gridStep) px",value:$gridStep,in:4...512) }
        if gridMode == 2 { Stepper("Колонок \(gridColumns)",value:$gridColumns,in:1...48) }
        Text(measure ?? "Выбери два слоя с Shift для измерения зазора.").font(.caption)
      }
      Menu("Копия под другой экран") {
        Button("Телефон · 390 × 844") { fitCopy(390,844) }
        Button("Планшет · 768 × 1024") { fitCopy(768,1024) }
        Button("Компьютер · 1440 × 900") { fitCopy(1440,900) }
      }
    }
  }
}
