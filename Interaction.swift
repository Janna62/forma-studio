import SwiftUI

struct CanvasInput: NSViewRepresentable {
  var move: (CGSize) -> Void
  var remove: () -> Void
  class Surface: NSView {
    var monitor: Any?
    var input: CanvasInput?
    override func hitTest(_ point: NSPoint) -> NSView? { nil }
    override func viewDidMoveToWindow() {
      if let monitor { NSEvent.removeMonitor(monitor); self.monitor = nil }
      guard window != nil else { return }
      monitor = NSEvent.addLocalMonitorForEvents(matching: [.scrollWheel,.keyDown,.leftMouseDown]) { [weak self] event in
        guard let self, let win = self.window, event.window === win, win.attachedSheet == nil, !self.isHiddenOrHasHiddenAncestor else { return event }
        if event.type == .keyDown {
          if [51,117].contains(event.keyCode), !(win.firstResponder is NSText),
             event.modifierFlags.intersection([.command,.control,.option]).isEmpty {
            if !event.isARepeat { self.input?.remove() }
            return nil
          }
        } else if self.visibleRect.contains(self.convert(event.locationInWindow, from:nil)) {
          if event.type == .scrollWheel {
            let f: CGFloat = event.hasPreciseScrollingDeltas ? 1 : 12
            self.input?.move(CGSize(width:event.scrollingDeltaX*f,height:event.scrollingDeltaY*f))
            return nil
          }
          if win.firstResponder is NSText { win.makeFirstResponder(nil) }
        }
        return event
      }
    }
  }
  func makeNSView(context: Context) -> Surface { Surface() }
  func updateNSView(_ view: Surface, context: Context) { view.input = self }
}

struct RangeEditor: NSViewRepresentable {
  var value: String
  var edit: (String)->Void
  var select: (NSRange)->Void
  class Delegate: NSObject, NSTextViewDelegate {
    var owner: RangeEditor
    var updating = false
    init(_ view: RangeEditor) { owner = view }
    func textDidChange(_ note: Notification) {
      guard !updating, let text = note.object as? NSTextView else { return }
      owner.edit(text.string)
      owner.select(text.selectedRange())
    }
    func textViewDidChangeSelection(_ note: Notification) {
      guard !updating, let text = note.object as? NSTextView else { return }
      owner.select(text.selectedRange())
    }
  }
  func makeCoordinator() -> Delegate { Delegate(self) }
  func makeNSView(context: Context) -> NSScrollView {
    let scroll = NSTextView.scrollableTextView()
    let text = scroll.documentView as! NSTextView
    text.isRichText = false
    text.allowsUndo = true
    text.font = .systemFont(ofSize:14)
    text.textContainerInset = NSSize(width:4,height:6)
    text.string = value
    text.delegate = context.coordinator
    return scroll
  }
  func updateNSView(_ scroll: NSScrollView, context: Context) {
    context.coordinator.owner = self
    let text = scroll.documentView as! NSTextView
    if text.string != value && !text.hasMarkedText() {
      context.coordinator.updating = true
      text.string = value
      context.coordinator.updating = false
    }
  }
}

extension TypeRun {
  static func styled(_ runs:[TypeRun], _ range:NSRange, _ color:String, _ accent:Bool) -> [TypeRun] {
    let cuts = Set(runs.flatMap { [$0.start,$0.end] } + [range.location,NSMaxRange(range)]).sorted()
    var result = [TypeRun]()
    for (l,r) in zip(cuts,cuts.dropFirst()) {
      let previous = runs.first { $0.start <= l && $0.end >= r }
      var next = previous ?? TypeRun(start:l,end:r)
      next.start = l
      next.end = r
      if NSLocationInRange(l,range) {
        next.ink = color
        if accent { next.weight = true; next.italic = true }
      } else if previous == nil { continue }
      if let p = result.last, p.end == l, p.ink == next.ink, p.weight == next.weight, p.italic == next.italic {
        result[result.count-1].end = r
      } else { result.append(next) }
    }
    return result
  }
  static func edited(_ runs:[TypeRun]?, _ old:String, _ new:String) -> [TypeRun]? {
    let x = Array(old.utf16), y = Array(new.utf16)
    var l = 0, r = 0
    while l < min(x.count,y.count) && x[l] == y[l] { l += 1 }
    while r < min(x.count,y.count)-l && x[x.count-r-1] == y[y.count-r-1] { r += 1 }
    let delta = y.count-x.count
    return runs?.compactMap { v in
      var n = v
      if v.start >= x.count-r { n.start += delta }
      else if v.start >= l { n.start = l }
      if v.end <= l { return v }
      n.end = v.end >= x.count-r ? v.end+delta : l
      return n.start < n.end ? n : nil
    }
  }
}

struct GlassPiece: View {
  let a:Layer
  let page:Sheet
  var body: some View {
    Piece(a:a).background {
      if let blur = a.glass, blur > 0, ["V","O","R"].contains(a.kind) {
        ZStack(alignment:.topLeading) {
          shade(page.paper)
          ForEach(page.items.prefix(while: { $0.id != a.id }).filter { $0.visible }) { layer in
            Piece(a:layer).rotationEffect(.degrees(layer.angle ?? 0)).position(x:layer.x,y:layer.y)
              .clipShape(ClipRegion(masks:page.masks(layer),offset:.zero,factor:1))
          }
        }.frame(width:page.W,height:page.H).compositingGroup().blur(radius:blur,opaque:true)
          .offset(x:page.W/2-a.x,y:page.H/2-a.y).rotationEffect(.degrees(-(a.angle ?? 0)))
          .frame(width:a.w,height:a.h).clipShape(GraphicShape(a:a),style:FillStyle(eoFill:true)).opacity(a.alpha ?? 1)
      }
    }
  }
}
