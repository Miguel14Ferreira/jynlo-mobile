import AVFoundation
import CallKit
import Foundation
import PushKit

/// Rings Jynlo calls on the native iOS call screen. A VoIP push from our server wakes the app;
/// iOS requires the call to be reported to CallKit straight away, which is done here in native
/// code, before JavaScript is even running. What the person taps (answer / decline / hang up)
/// is kept until the app reads it.
final class CallRingerCenter: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
  static let shared = CallRingerCenter()

  private var registry: PKPushRegistry?
  private(set) var voipToken: String?
  private let provider: CXProvider
  private var calls: [UUID: String] = [:]
  private var answered: Set<UUID> = []
  private var endedByApp: Set<UUID> = []
  private var pending: [[String: String]] = []
  var onChange: (() -> Void)?

  override init() {
    let config = CXProviderConfiguration()
    config.supportsVideo = true
    config.maximumCallGroups = 1
    config.maximumCallsPerCallGroup = 1
    config.supportedHandleTypes = [.generic]
    config.includesCallsInRecents = false
    provider = CXProvider(configuration: config)
    super.init()
    provider.setDelegate(self, queue: nil)
  }

  func start() {
    if registry != nil { return }
    // VoIP pushes only work when the app declares the "voip" background mode (off since App Review 2.5.4).
    let modes = Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String] ?? []
    guard modes.contains("voip") else { return }
    let pushRegistry = PKPushRegistry(queue: DispatchQueue.main)
    pushRegistry.delegate = self
    pushRegistry.desiredPushTypes = [.voIP]
    registry = pushRegistry
  }

  // MARK: PushKit

  func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
    voipToken = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
    onChange?()
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    voipToken = nil
  }

  func pushRegistry(_ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload,
                    for type: PKPushType, completion: @escaping () -> Void) {
    let data = payload.dictionaryPayload
    let caller = (data["caller"] as? String) ?? "Jynlo"
    let video = (data["media"] as? String) == "video"
    reportIncoming(caller: caller, video: video, completion: completion)
  }

  private func reportIncoming(caller: String, video: Bool, completion: @escaping () -> Void) {
    let uuid = UUID()
    let update = CXCallUpdate()
    update.remoteHandle = CXHandle(type: .generic, value: caller)
    update.localizedCallerName = caller
    update.hasVideo = video
    update.supportsHolding = false
    update.supportsGrouping = false
    update.supportsUngrouping = false
    update.supportsDTMF = false
    provider.reportNewIncomingCall(with: uuid, update: update) { [weak self] error in
      if error == nil, let self = self {
        self.calls[uuid] = caller
        // Same 45 seconds as the server's ring: stop if nobody answers.
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in
          guard let self = self, self.calls[uuid] != nil, !self.answered.contains(uuid) else { return }
          self.provider.reportCall(with: uuid, endedAt: nil, reason: .unanswered)
          self.calls.removeValue(forKey: uuid)
        }
      }
      completion()
    }
  }

  // MARK: App side

  var isRinging: Bool {
    return calls.keys.contains { !answered.contains($0) }
  }

  func takePending() -> [[String: String]] {
    let out = pending
    pending.removeAll()
    return out
  }

  /// The app already shows or no longer has this call: stop the native ringing.
  func stopRinging() {
    for uuid in calls.keys where !answered.contains(uuid) {
      provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
      calls.removeValue(forKey: uuid)
    }
  }

  /// The call that was answered on the native screen has ended in the app.
  func endCalls() {
    for uuid in Array(calls.keys) {
      endedByApp.insert(uuid)
      provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
    }
    calls.removeAll()
    answered.removeAll()
  }

  private func record(_ type: String, _ uuid: UUID, _ caller: String) {
    pending.append(["type": type, "caller": caller, "id": uuid.uuidString])
    onChange?()
  }

  // MARK: CallKit

  func providerDidReset(_ provider: CXProvider) {
    calls.removeAll()
    answered.removeAll()
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    answered.insert(action.callUUID)
    record("answer", action.callUUID, calls[action.callUUID] ?? "")
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    let uuid = action.callUUID
    let caller = calls.removeValue(forKey: uuid) ?? ""
    let wasAnswered = answered.remove(uuid) != nil
    if endedByApp.remove(uuid) == nil {
      record(wasAnswered ? "hangup" : "decline", uuid, caller)
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {}
  func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {}
}
