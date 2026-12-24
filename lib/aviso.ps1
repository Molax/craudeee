# Windows notice. One argument: base64 of { app, tag, xml }. Text never becomes a command.
param([string]$x)
$j = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($x)) | ConvertFrom-Json
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
$d = New-Object Windows.Data.Xml.Dom.XmlDocument
$d.LoadXml($j.xml)
# VS Code's own name and icon; other editors go under PowerShell's. Windows takes an app it has not met on the first notice (its `Setting` fails until then: not a test).
$id = if ($j.app) { $j.app } else { '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe' }
$t = New-Object Windows.UI.Notifications.ToastNotification $d
$t.Tag = $j.tag
$t.Group = 'craude'
try { [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($id).Show($t) } catch { exit 1 }
Start-Sleep -Milliseconds 200 # leaving at once can lose it
