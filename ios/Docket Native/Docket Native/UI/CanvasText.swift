import SwiftUI
import UIKit

/// Canvas HTML (instructions, announcements) as readable native text: bold,
/// italics, lists and tappable links kept, images and embeds dropped (they
/// open in Canvas). UIKit's HTML import loads images synchronously, so those
/// tags are removed before parsing.
enum CanvasText {
    static func parse(_ html: String) -> NSAttributedString? {
        var s = html
        for pattern in ["<img[^>]*>", "<iframe[\\s\\S]*?</iframe>", "<script[\\s\\S]*?</script>", "<style[\\s\\S]*?</style>", "<video[\\s\\S]*?</video>", "<audio[\\s\\S]*?</audio>", "<link[^>]*>"] {
            s = s.replacingOccurrences(of: pattern, with: "", options: [.regularExpression, .caseInsensitive])
        }
        // A blank line between paragraphs (Text ignores paragraph spacing).
        s = s.replacingOccurrences(of: "</p>", with: "</p><br>", options: .caseInsensitive)
        // Lists as plain bullet lines (the import drops the markers).
        for (tag, text) in [("<ul[^>]*>", ""), ("</ul>", ""), ("<ol[^>]*>", ""), ("</ol>", ""), ("<li[^>]*>", "<div>• "), ("</li>", "</div>")] {
            s = s.replacingOccurrences(of: tag, with: text, options: [.regularExpression, .caseInsensitive])
        }
        let doc = "<meta charset=\"utf-8\"><style>body{font-family:-apple-system;font-size:17px}</style>" + s
        return try? NSAttributedString(data: Data(doc.utf8), options: [.documentType: NSAttributedString.DocumentType.html, .characterEncoding: String.Encoding.utf8.rawValue], documentAttributes: nil)
    }

    /// Plain text, for word counts and the summary request.
    static func plain(_ html: String) -> String {
        html.replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
            .replacingOccurrences(of: "&nbsp;", with: " ")
            .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// The parsed text at a reading size, in the theme's ink, links in the accent.
    static func styled(_ ns: NSAttributedString, size: CGFloat, ink: Color, link: Color) -> AttributedString {
        var out = AttributedString()
        let full = NSRange(location: 0, length: ns.length)
        ns.enumerateAttributes(in: full) { attrs, range, _ in
            var piece = AttributedString(ns.attributedSubstring(from: range).string)
            let traits = (attrs[.font] as? UIFont)?.fontDescriptor.symbolicTraits ?? []
            var font = Font.system(size: size)
            if traits.contains(.traitBold) { font = font.weight(.semibold) }
            if traits.contains(.traitItalic) { font = font.italic() }
            piece.font = font
            piece.foregroundColor = ink
            if let url = attrs[.link] as? URL ?? (attrs[.link] as? String).flatMap(URL.init(string:)) {
                piece.link = url
                piece.foregroundColor = link
                piece.underlineStyle = .single
            }
            out.append(piece)
        }
        // Trim the trailing blank lines the HTML import leaves.
        while let last = out.characters.last, last.isNewline { out.removeSubrange(out.index(beforeCharacter: out.endIndex)..<out.endIndex) }
        return out
    }
}
