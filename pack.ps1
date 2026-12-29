# 一键打包：把「导航页 + 五个单文件页面」摊平到「打包版」文件夹，方便整包发送 / 拷到 U 盘。
# 由 一键打包.bat 调用；也可以右键「使用 PowerShell 运行」。
# 输出目录 打包版/ 已写入 .gitignore，不会进仓库。

$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
if (-not $root) { $root = Split-Path -Parent $MyInvocation.MyCommand.Path }
$srcIndex = Join-Path $root 'index.html'
$dest = Join-Path $root '打包版'

if (-not (Test-Path -LiteralPath $srcIndex)) { throw "找不到根目录导航页：$srcIndex" }

Write-Host ''
Write-Host '星布谷地资料库 · 一键打包' -ForegroundColor Cyan
Write-Host "  源目录：$root"
Write-Host ''

# 1. 重建输出目录
if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force }
New-Item -ItemType Directory -Path $dest | Out-Null

# 2. 从导航页里读出所有单文件页面链接（如 种花清单/星布谷地种花清单.html），复制过去并摊平
$html = [IO.File]::ReadAllText($srcIndex)
$refs = [regex]::Matches($html, 'href="([^"]+\.html)"') |
  ForEach-Object { $_.Groups[1].Value } |
  Where-Object { $_ -notmatch '^(?:[a-z]+:|#)' } |
  Select-Object -Unique

if (-not $refs) { throw '导航页里没有找到任何 .html 链接' }

$rows = @()
$missing = @()
$seen = @{}
foreach ($ref in $refs) {
  $src = Join-Path $root ($ref -replace '/', '\')
  $name = Split-Path -Leaf $ref
  if (-not (Test-Path -LiteralPath $src)) { $missing += $ref; continue }
  if ($seen.ContainsKey($name)) { throw "打包后文件名冲突：$ref 和 $($seen[$name]) 都叫 $name" }
  $seen[$name] = $ref
  Copy-Item -LiteralPath $src -Destination (Join-Path $dest $name) -Force
  $rows += [pscustomobject]@{
    '文件'   = $name
    '大小'   = '{0:N0} KB' -f ((Get-Item -LiteralPath $src).Length / 1KB)
    '原路径' = $ref
  }
}
# 3. 导航页也复制一份，href 去掉「子文件夹/」前缀
$flat = [regex]::Replace($html, 'href="(?:\./)?(?:[^"/]+/)+([^"/]+\.html)"', 'href="$1"')
$utf8 = New-Object System.Text.UTF8Encoding($false)
$outIndex = Join-Path $dest 'index.html'
[IO.File]::WriteAllText($outIndex, $flat, $utf8)
$rows += [pscustomobject]@{
  '文件'   = 'index.html'
  '大小'   = '{0:N0} KB' -f ((Get-Item -LiteralPath $outIndex).Length / 1KB)
  '原路径' = 'index.html（链接已去掉子文件夹）'
}

# 4. 检查：摊平后的每个链接都必须指向打包目录里真实存在的文件
$bad = [regex]::Matches($flat, 'href="([^"]+\.html)"') |
  ForEach-Object { $_.Groups[1].Value } |
  Where-Object { -not (Test-Path -LiteralPath (Join-Path $dest $_)) }

Write-Host '  复制清单（打包版/<文件>  ←  原路径）：'
foreach ($r in $rows) {
  Write-Host ('    {0,9}  {1}' -f $r.'大小', $r.'文件')
  Write-Host ('    {0,9}  ← {1}' -f '', $r.'原路径') -ForegroundColor DarkGray
}
Write-Host ''
if ($missing.Count) {
  Write-Host '！导航页里有这些链接，但源文件不存在：' -ForegroundColor Yellow
  $missing | ForEach-Object { Write-Host "    $_" -ForegroundColor Yellow }
}
if ($bad.Count) { throw ('打包后仍有链接指向不存在的文件：' + ($bad -join '、')) }

# 5. 打成一个 zip，解压出来就是 6 个 html（不带目录）
$zipName = '星布谷地攻略_bySK.zip'
$zipPath = Join-Path $dest $zipName
$items = @($rows | ForEach-Object { Join-Path $dest $_.'文件' })
Write-Host "正在压缩 $zipName …"
Compress-Archive -LiteralPath $items -DestinationPath $zipPath -CompressionLevel Optimal -Force
$zipKB = [math]::Round((Get-Item -LiteralPath $zipPath).Length / 1KB)
Write-Host ('  压缩包：{0}（{1:N0} KB）' -f $zipName, $zipKB) -ForegroundColor DarkGray
Write-Host ''

$files = @(Get-ChildItem -LiteralPath $dest -File | Where-Object { $_.Name -ne $zipName })
$sizeMB = [math]::Round((($files | Measure-Object Length -Sum).Sum / 1MB), 1)

Write-Host ("完成：{0} 个页面（共 {1} MB）+ 1 个 zip（{2:N0} KB）" -f $files.Count, $sizeMB, $zipKB) -ForegroundColor Green
Write-Host "输出目录：$dest"
Write-Host '发朋友直接发那个 zip；自己看就用文件夹里的 index.html。'
Write-Host ''
