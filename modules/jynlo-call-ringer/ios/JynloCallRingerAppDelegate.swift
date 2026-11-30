import ExpoModulesCore

/// Registers for VoIP pushes as the app launches, including when iOS wakes it for a call.
public class JynloCallRingerAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication,
                          didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    CallRingerCenter.shared.start()
    return true
  }
}
