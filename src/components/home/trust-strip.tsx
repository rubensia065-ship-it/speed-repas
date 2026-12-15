import { Bike, ChefHat, ReceiptText } from "lucide-react";

const ITEMS = [
  {
    icon: ChefHat,
    title: "Préparé à la commande",
    text: "Des plats cuisinés au moment où vous commandez.",
  },
  {
    icon: Bike,
    title: "Livraison à Ouagadougou",
    text: "Vos plats arrivent chauds, à l'adresse indiquée.",
  },
  {
    icon: ReceiptText,
    title: "Suivi transparent",
    text: "Suivez chaque étape, de la cuisine jusqu'à vous.",
  },
];

export function TrustStrip() {
  return (
    <section aria-label="Les engagements Speed Repas" className="mt-8 sm:mt-10">
      <div className="grid gap-2.5 rounded-[1.5rem] border border-line/80 bg-white/50 p-3 sm:grid-cols-3 sm:gap-0 sm:p-2">
        {ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 sm:px-4 ${
                index > 0 ? "sm:border-l sm:border-line/70" : ""
              }`}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange/10 text-orange">
                <Icon className="size-4.5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold sm:text-[13px]">{item.title}</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted sm:text-[11.5px]">
                  {item.text}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
