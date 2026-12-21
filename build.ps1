$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$manifest = Get-Content -Raw (Join-Path $PSScriptRoot 'stash-ember.yml')
if ($manifest -notmatch '(?m)^version: (\d+\.\d+\.\d+)\s*$') { throw 'Invalid version' }
$version = $Matches[1]
$path = "packages/stash-ember-$version.zip"
$zip = Join-Path $PSScriptRoot $path
New-Item -ItemType Directory -Force (Split-Path $zip) | Out-Null
$stream = [IO.File]::Open($zip, 'Create')
try {
  $archive = [IO.Compression.ZipArchive]::new($stream, 'Create')
  try {
    foreach ($name in 'stash-ember.yml','Ember.css','Ember.js','artwork.py') {
      $entry = $archive.CreateEntry($name)
      $entry.LastWriteTime = [DateTimeOffset]::Parse('2026-01-01T00:00:00Z')
      $out = $entry.Open()
      try {
        $bytes = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $name))
        $out.Write($bytes,0,$bytes.Length)
      } finally { $out.Dispose() }
    }
  } finally { $archive.Dispose() }
} finally { $stream.Dispose() }
$hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
$date = [DateTime]::UtcNow.ToString('yyyy-MM-dd HH:mm:ss')
$index = @"
- id: "stash-ember"
  name: "Stash Ember"
  version: "$version"
  date: "$date"
  path: "$path"
  sha256: "$hash"
"@
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'index.yml'),$index + [Environment]::NewLine)
Write-Output $index

