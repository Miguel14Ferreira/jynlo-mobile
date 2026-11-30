import ExpoModulesCore

public class JynloCallRingerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("JynloCallRinger")

    Events("onCallRingerChange")

    OnCreate {
      CallRingerCenter.shared.start()
      CallRingerCenter.shared.onChange = { [weak self] in
        self?.sendEvent("onCallRingerChange", [:])
      }
    }

    Function("voipToken") { () -> String? in
      return CallRingerCenter.shared.voipToken
    }

    Function("takePendingActions") { () -> [[String: String]] in
      return CallRingerCenter.shared.takePending()
    }

    Function("isRinging") { () -> Bool in
      return CallRingerCenter.shared.isRinging
    }

    // Same names as on Android so the app code stays shared.
    Function("show") { (_: String, _: String, _: String, _: String, _: String) -> Bool in
      return false
    }

    Function("cancel") {
      CallRingerCenter.shared.stopRinging()
    }

    Function("release") {
      CallRingerCenter.shared.endCalls()
    }

    Function("canUseFullScreen") { () -> Bool in
      return true
    }
  }
}
