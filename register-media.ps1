$ErrorActionPreference = 'Stop'

$folder = Split-Path -Parent $MyInvocation.MyCommand.Path
$application = @($folder, (Split-Path -Parent $folder)) |
  ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter '*.exe' -File -ErrorAction SilentlyContinue } |
  Where-Object { $_.Name -notmatch 'unins' } |
  Select-Object -First 1

if ($null -eq $application) {
  Write-Host 'No application EXE was found beside this script.'
  exit 1
}

$base = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Software\Classes')
$groups = @{
  'NingranMediaViewer.video' = @('.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v')
  'NingranMediaViewer.image' = @('.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg')
  'NingranMediaViewer.audio' = @('.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg')
  'NingranMediaViewer.pdf' = @('.pdf')
}

foreach ($group in $groups.GetEnumerator()) {
  $programKey = $base.CreateSubKey($group.Key)
  $programKey.SetValue('', 'Ningran Media Player')
  $programKey.CreateSubKey('DefaultIcon').SetValue('', ('"{0}",0' -f $application.FullName))
  $programKey.CreateSubKey('shell\open\command').SetValue('', ('"{0}" "{1}"' -f $application.FullName, '%1'))
  foreach ($extension in $group.Value) {
    $extensionKey = $base.CreateSubKey($extension)
    $extensionKey.CreateSubKey('OpenWithProgids').SetValue($group.Key, [byte[]]@(), [Microsoft.Win32.RegistryValueKind]::None)
    $extensionKey.CreateSubKey('shell\OpenWithNingran\command').SetValue('', ('"{0}" "{1}"' -f $application.FullName, '%1'))
    $extensionKey.Close()
  }
  $programKey.Close()
}

$base.Close()
Write-Host 'Association completed. Right-click a supported file and choose Open with Ningran Media Player.'
exit 0
