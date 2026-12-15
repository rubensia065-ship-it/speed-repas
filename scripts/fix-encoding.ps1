$p = "supabase\migrations\202612130001_initial_schema.sql"
$s = [System.IO.File]::ReadAllText((Resolve-Path $p), [System.Text.Encoding]::UTF8)
$map = [ordered]@{
  'Ã©' = 'é'
  'Ã¨' = 'è'
  'Ãª' = 'ê'
  'Ã ' = 'à'
  'Ã§' = 'ç'
  'Ã»' = 'û'
  'Ã®' = 'î'
  'Ã´' = 'ô'
  'Ã¢' = 'â'
  'Ã¹' = 'ù'
  'Ã«' = 'ë'
  'Ã¯' = 'ï'
  'â€™' = '’'
  'â€“' = '–'
  'â€”' = '—'
  'Å“' = 'œ'
  'Â°' = '°'
  'Â«' = '«'
  'Â»' = '»'
}
foreach ($k in $map.Keys) { $s = $s.Replace($k, $map[$k]) }
[System.IO.File]::WriteAllText((Resolve-Path $p), $s, [System.Text.UTF8Encoding]::new($false))
Select-String -Path $p -Pattern 'Création de commande|plus disponible|sélectionnée' | Select-Object -First 4 Line
