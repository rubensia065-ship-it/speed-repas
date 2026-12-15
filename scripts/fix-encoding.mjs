import fs from "node:fs";

const p = "supabase/migrations/202612130001_initial_schema.sql";
let s = fs.readFileSync(p, "utf8");
const map = {
  "Ã©": "é",
  "Ã¨": "è",
  "Ãª": "ê",
  "Ã ": "à",
  "Ã§": "ç",
  "Ã»": "û",
  "Ã®": "î",
  "Ã´": "ô",
  "Ã¢": "â",
  "Ã¹": "ù",
  "Ã«": "ë",
  "Ã¯": "ï",
  "â€™": "’",
  "â€“": "–",
  "â€”": "—",
  "Å“": "œ",
  "Â°": "°",
  "Â«": "«",
  "Â»": "»",
};
for (const [from, to] of Object.entries(map)) s = s.split(from).join(to);
fs.writeFileSync(p, s, "utf8");
console.log(s.match(/Création de commande|plus disponible|sélectionnée/g)?.slice(0, 4));
