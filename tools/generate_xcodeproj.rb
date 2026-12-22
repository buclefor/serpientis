# Regenerates ios/Lanzabolas.xcodeproj. Only needed after adding or removing Swift files.
# Usage: gem install xcodeproj && ruby tools/generate_xcodeproj.rb
require 'xcodeproj'

ios = File.expand_path('../ios', __dir__)
path = File.join(ios, 'Lanzabolas.xcodeproj')
project = Xcodeproj::Project.new(path)

app = project.new_target(:application, 'Lanzabolas', :ios, '16.0', nil, :swift)
group = project.main_group.new_group('Lanzabolas', 'Lanzabolas')
sources = Dir[File.join(ios, 'Lanzabolas', '*.swift')].sort.map { |file| group.new_file(File.basename(file)) }
app.add_file_references(sources)
app.add_resources([group.new_file('Assets.xcassets')])
group.new_file('Info.plist')
game = project.main_group.new_reference('../game')
game.last_known_file_type = 'folder'
app.add_resources([game])

tests = project.new_target(:ui_test_bundle, 'LanzabolasUITests', :ios, '16.0', nil, :swift)
test_group = project.main_group.new_group('LanzabolasUITests', 'LanzabolasUITests')
tests.add_file_references([test_group.new_file('GameplayTests.swift')])
tests.add_dependency(app)

shared = {
  'GENERATE_INFOPLIST_FILE' => 'YES',
  'SWIFT_VERSION' => '5.0',
  'IPHONEOS_DEPLOYMENT_TARGET' => '16.0',
  'TARGETED_DEVICE_FAMILY' => '1',
  'CODE_SIGN_STYLE' => 'Automatic',
  'CURRENT_PROJECT_VERSION' => '1',
  'MARKETING_VERSION' => '1.0',
}
app.build_configurations.each do |config|
  config.build_settings.merge!(shared).merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.buclefor.lanzabolas',
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'INFOPLIST_FILE' => 'Lanzabolas/Info.plist',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Lanzabolas',
    'INFOPLIST_KEY_LSApplicationCategoryType' => 'public.app-category.games',
    'INFOPLIST_KEY_UIStatusBarHidden' => 'YES',
    'INFOPLIST_KEY_UISupportedInterfaceOrientations' => 'UIInterfaceOrientationPortrait',
    'INFOPLIST_KEY_UIRequiresFullScreen' => 'YES',
    'ASSETCATALOG_COMPILER_APPICON_NAME' => 'AppIcon',
  )
  config.build_settings.delete('ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME')
end
tests.build_configurations.each do |config|
  config.build_settings.merge!(shared).merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.buclefor.lanzabolas.uitests',
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'TEST_TARGET_NAME' => 'Lanzabolas',
  )
end

project.root_object.attributes['TargetAttributes'] = { tests.uuid => { 'TestTargetID' => app.uuid } }
project.root_object.development_region = 'es'
project.root_object.known_regions = %w[es Base]
project.save

scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app, tests, launch_target: true)
scheme.save_as(path, 'Lanzabolas', true)
