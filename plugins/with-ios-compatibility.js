const { withPodfile } = require('expo/config-plugins');

// 新しい Xcode でビルドできるよう、各 Pod の最小 iOS バージョンを揃える。
module.exports = function withIOSCompatibility(config) {
  return withPodfile(config, (cfg) => {
    const marker = '# Ryote-i minimum deployment target';
    let contents = cfg.modResults.contents;
    if (!contents.includes(marker)) {
      const anchor = '  post_install do |installer|\n';
      if (!contents.includes(anchor)) {
        throw new Error('Podfile に post_install が見つかりません。');
      }
      const patch = `${anchor}    ${marker}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current) < Gem::Version.new('15.1')
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end
`;
      contents = contents.replace(anchor, patch);
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
};

// iOS 27 以降で必須となる UIScene ライフサイクルに対応する。
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');
const withDeploymentTarget = module.exports;

module.exports = function withIOSCompatibility(config) {
  config = withDeploymentTarget(config);

  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).RyoteiSceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });

  return withAppDelegate(config, (cfg) => {
    let s = cfg.modResults.contents;
    if (s.includes('class RyoteiSceneDelegate')) return cfg;

    const original = `#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif`;
    if (!s.includes(original)) {
      throw new Error('AppDelegate.swift の起動処理を UIScene に移行できませんでした。');
    }
    s = s.replace(original, '    self.sceneLaunchOptions = launchOptions');
    s = s.replace(
      '  var window: UIWindow?',
      '  var window: UIWindow?\n  var sceneLaunchOptions: [UIApplication.LaunchOptionsKey: Any]?',
    );

    s += `
class RyoteiSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var appDelegate: AppDelegate? {
    UIApplication.shared.delegate as? AppDelegate
  }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene, let app = appDelegate else { return }
    var launchOptions = app.sceneLaunchOptions ?? [:]

    if let context = connectionOptions.urlContexts.first {
      launchOptions[.url] = context.url
      _ = app.application(UIApplication.shared, open: context.url, options: urlOptions(context))
    }
    if let activity = connectionOptions.userActivities.first {
      launchOptions[.userActivityDictionary] = [
        UIApplication.LaunchOptionsKey.userActivityType: activity.activityType,
        UIApplication.LaunchOptionsKey(rawValue: "UIApplicationLaunchOptionsUserActivityKey"): activity,
      ]
      _ = app.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
    }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    app.window = window
    app.reactNativeFactory?.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
    window.makeKeyAndVisible()
  }

  private func urlOptions(_ context: UIOpenURLContext) -> [UIApplication.OpenURLOptionsKey: Any] {
    var options: [UIApplication.OpenURLOptionsKey: Any] = [
      .openInPlace: context.options.openInPlace,
    ]
    if let source = context.options.sourceApplication {
      options[.sourceApplication] = source
    }
    if let annotation = context.options.annotation {
      options[.annotation] = annotation
    }
    return options
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    for context in URLContexts {
      _ = appDelegate?.application(UIApplication.shared, open: context.url, options: urlOptions(context))
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = appDelegate?.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    appDelegate?.applicationDidBecomeActive(UIApplication.shared)
  }

  func sceneWillResignActive(_ scene: UIScene) {
    appDelegate?.applicationWillResignActive(UIApplication.shared)
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    appDelegate?.applicationWillEnterForeground(UIApplication.shared)
  }

  func sceneDidEnterBackground(_ scene: UIScene) {
    appDelegate?.applicationDidEnterBackground(UIApplication.shared)
  }
}
`;
    cfg.modResults.contents = s;
    return cfg;
  });
};
