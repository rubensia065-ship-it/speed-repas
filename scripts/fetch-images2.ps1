$ErrorActionPreference = "Stop"
$imgs = [ordered]@{
  'sandwich' = 'photo-1553909489-cd47e0907980'
  'drinks'   = 'photo-1581636625402-29b2a704ef13'
  'promo'    = 'photo-1571091718767-18b5b1457add'
  'hero-chicken' = 'photo-1532550907401-a500c9a57435'
  'meal-1'   = 'photo-1544025162-d76694265947'
  'meal-2'   = 'photo-1565299624946-b28f40a0ae38'
}
foreach ($k in $imgs.Keys) {
  $u = "https://images.unsplash.com/$($imgs[$k])?auto=format&fit=crop&w=1400&q=82"
  curl.exe -L -s -A "Mozilla/5.0" $u -o "public\images\food\$k.jpg"
  $len = (Get-Item "public\images\food\$k.jpg").Length
  Write-Output "$k $len"
}
