require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'JynloCallRinger'
  s.version        = package['version']
  s.summary        = 'Rings Jynlo calls on the native iOS call screen (CallKit + PushKit).'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Jynlo'
  s.homepage       = 'https://jynlosports.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CallKit', 'PushKit', 'AVFoundation'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
