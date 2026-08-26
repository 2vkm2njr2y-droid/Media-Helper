$ErrorActionPreference = 'Stop'

$base = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Software\Classes')
$groups = @{
  'NingranMediaViewer.video' = @('.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v')
  'NingranMediaViewer.image' = @('.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg')
  'NingranMediaViewer.audio' = @('.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg')
  'NingranMediaViewer.pdf' = @('.pdf')
}
$oldVerb = -join [char[]]@(0x7528, 0x51DD, 0x7136, 0x5A92, 0x4F53, 0x67E5, 0x770B, 0x5668, 0x6253, 0x5F00)

foreach ($group in $groups.GetEnumerator()) {
  foreach ($extension in $group.Value) {
    $extensionKey = $base.OpenSubKey($extension, $true)
    if ($null -eq $extensionKey) { continue }
    $openWith = $extensionKey.OpenSubKey('OpenWithProgids', $true)
    if ($null -ne $openWith) {
      $openWith.DeleteValue($group.Key, $false)
      $openWith.Close()
    }
    foreach ($verb in @('OpenWithNingran', $oldVerb)) {
      try { $extensionKey.DeleteSubKeyTree(('shell\' + $verb), $false) } catch { }
    }
    $extensionKey.Close()
  }
  try { $base.DeleteSubKeyTree($group.Key, $false) } catch { }
}

$base.Close()
Write-Host 'Association removed.'
exit 0
