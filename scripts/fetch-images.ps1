$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force public\images\food | Out-Null
$imgs = [ordered]@{
  'hero-pizza'   = 'photo-1574071318508-1cdbab80d002'
  'hero-burger'  = 'photo-1568901346375-23c9450c58cd'
  'hero-chicken' = 'photo-1626082927389-6cd097cdc6ec'
  'pizza'        = 'photo-1513104890138-7c749659a591'
  'burger'       = 'photo-1550547660-d9450f859349'
  'sandwich'     = 'photo-1528735602780-2552fd46c7af'
  'chicken'      = 'photo-1562967914-608f82629710'
  'sides'        = 'photo-1573080496219-bb080dd4f877'
  'drinks'       = 'photo-1544145945-f90425340c7e'
  'desserts'     = 'photo-1551024506-0bccd828d307'
  'meal-1'       = 'photo-1504674900247-0877df9cc836'
  'meal-2'       = 'photo-1547592180-85f173990554'
  'promo'        = 'photo-1552895638-f7fe08d2f7d5'
}
foreach ($k in $imgs.Keys) {
  $u = "https://images.unsplash.com/$($imgs[$k])?auto=format&fit=crop&w=1400&q=82"
  curl.exe -L -s -A "Mozilla/5.0" $u -o "public\images\food\$k.jpg"
  $len = (Get-Item "public\images\food\$k.jpg").Length
  Write-Output "$k $len"
}
