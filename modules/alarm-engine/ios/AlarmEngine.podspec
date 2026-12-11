Pod::Spec.new do |s|
  s.name           = 'AlarmEngine'
  s.version        = '1.0.0'
  s.summary        = 'Native background alarm engine for Atech Alarm'
  s.description    = 'Schedules exact alarms, plays background alarm audio, and handles wake-up checks.'
  s.author         = 'Atech'
  s.homepage       = 'https://github.com/Xerman09/atech-alarm'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
