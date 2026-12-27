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
