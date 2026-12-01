import UserNotifications

/// Adds the sender's public profile photo to Jynlo message notifications.
/// The photo is attached as the notification's thumbnail. Any failure shows the
/// notification exactly as it arrived.
class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var bestAttempt: UNMutableNotificationContent?

  override func didReceive(_ request: UNNotificationRequest,
                           withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
    self.contentHandler = contentHandler
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    bestAttempt = content
    guard let url = Self.avatarURL(content.userInfo) else {
      contentHandler(content)
      return
    }
    var download = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 8)
    download.httpMethod = "GET"
    URLSession.shared.dataTask(with: download) { [weak self] data, response, _ in
      guard let self = self else { return }
      let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
      guard ok, let data = data, data.count > 0, data.count < 5_000_000 else {
        self.finish(content)
        return
      }
      if let attachment = Self.attachment(data, mime: response?.mimeType) {
        content.attachments = [attachment]
      }
      self.finish(content)
    }.resume()
  }

  override func serviceExtensionTimeWillExpire() {
    if let content = bestAttempt { finish(content) }
  }

  private func finish(_ content: UNNotificationContent) {
    guard let handler = contentHandler else { return }
    contentHandler = nil
    handler(content)
  }

  /// Only https photos sent by our server (Expo's rich content or our own data field).
  static func avatarURL(_ info: [AnyHashable: Any]) -> URL? {
    var candidates: [Any?] = []
    if let rich = info["_richContent"] as? [String: Any] { candidates.append(rich["image"]) }
    if let rich = info["richContent"] as? [String: Any] { candidates.append(rich["image"]) }
    if let body = info["body"] as? [String: Any] { candidates.append(body["senderAvatar"]) }
    if let data = info["data"] as? [String: Any] { candidates.append(data["senderAvatar"]) }
    candidates.append(info["senderAvatar"])
    for case let text as String in candidates {
      if let url = URL(string: text), url.scheme == "https", url.host != nil { return url }
    }
    return nil
  }

  static func attachment(_ data: Data, mime: String?) -> UNNotificationAttachment? {
    let ext = (mime ?? "").contains("png") ? "png" : "jpg"
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent(UUID().uuidString).appendingPathExtension(ext)
    do {
      try data.write(to: file)
      return try UNNotificationAttachment(identifier: "sender-avatar", url: file, options: nil)
    } catch {
      return nil
    }
  }
}
