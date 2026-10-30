import WebKit

/// Files Docket hands over (submissions, Canvas files, exports). On a Mac
/// they go to Downloads like Safari's; on iPhone they're kept for the share
/// sheet, which offers Save to Files.
final class Downloads: NSObject, WKDownloadDelegate {
    static let shared = Downloads()

    /// Set by each platform to show the finished file.
    var finished: ((URL) -> Void)?
    var failed: ((String) -> Void)?

    private var destinations: [ObjectIdentifier: URL] = [:]

    private var folder: URL {
        #if os(macOS)
        return FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        #else
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Downloads", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
        #endif
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let name = suggestedFilename.isEmpty ? "Download" : suggestedFilename.replacingOccurrences(of: "/", with: "-")
        let destination = Self.unused(name, in: folder)
        destinations[ObjectIdentifier(download)] = destination
        completionHandler(destination)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = destinations.removeValue(forKey: ObjectIdentifier(download)) else { return }
        finished?(file)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        destinations.removeValue(forKey: ObjectIdentifier(download))
        if (error as NSError).code != NSURLErrorCancelled { failed?(error.localizedDescription) }
    }

    /// "Essay.pdf", then "Essay 2.pdf", like Finder.
    static func unused(_ name: String, in folder: URL) -> URL {
        let base = (name as NSString).deletingPathExtension
        let ext = (name as NSString).pathExtension
        var candidate = folder.appendingPathComponent(name)
        var n = 2
        while FileManager.default.fileExists(atPath: candidate.path) {
            let numbered = "\(base) \(n)"
            candidate = folder.appendingPathComponent(ext.isEmpty ? numbered : "\(numbered).\(ext)")
            n += 1
        }
        return candidate
    }
}
