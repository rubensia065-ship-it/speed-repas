import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "SpeedRepas!2026";
fs.mkdirSync(".artifacts", { recursive: true });

const results = [];
const consoleErrors = [];

function check(name, condition, detail = "") {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: "fr-FR",
  permissions: ["geolocation"],
  geolocation: { latitude: 12.3714, longitude: -1.5197, accuracy: 25 },
});
// Le clic « Envoyer au livreur » ouvre WhatsApp dans un nouvel onglet.
// On intercepte wa.me pour ne jamais contacter le réseau pendant les tests.
await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
  route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<!doctype html><title>WhatsApp test</title><p>WhatsApp</p>",
  }),
);

const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() !== "error") return;
  // Le test 404 charge volontairement une page absente : le navigateur
  // journalise alors une erreur réseau attendue.
  if (
    message.text().includes("status of 404") &&
    page.url().includes("page-inexistante")
  ) {
    return;
  }
  consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));
page.on("dialog", (dialog) => dialog.accept());
const notFoundUrls = [];
page.on("response", (response) => {
  if (response.status() === 404) notFoundUrls.push(response.url());
});

try {
  // ── Accueil ────────────────────────────────────────────────────────────────
  await page.goto(BASE, { waitUntil: "networkidle" });
  check("Accueil: titre", (await page.title()).includes("Speed Repas"), await page.title());
  check(
    "Accueil: hero visible",
    await page.getByRole("heading", { level: 1 }).first().isVisible(),
  );
  check(
    "Accueil: catégories",
    (await page.getByRole("link", { name: /Pizzas/ }).count()) > 0,
  );
  const productCards = page.locator("article");
  check("Accueil: produits", (await productCards.count()) >= 4, `${await productCards.count()} cartes`);
  await page.screenshot({ path: ".artifacts/home-desktop.png", fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle" });
  check("Mobile: bottom nav", await page.getByRole("navigation", { name: "Navigation mobile" }).isVisible());
  await page.screenshot({ path: ".artifacts/home-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  // ── Recherche + menu + tri ────────────────────────────────────────────────
  await page.getByRole("searchbox", { name: "Rechercher dans le menu" }).first().fill("pizza");
  await page.getByRole("searchbox", { name: "Rechercher dans le menu" }).first().press("Enter");
  await page.waitForURL(/\/menu\?q=pizza/);
  await page.waitForLoadState("networkidle");
  check("Recherche: résultats pizza", (await page.locator("article").count()) > 0);
  check("Recherche: texte", (await page.locator("body").innerText()).toLowerCase().includes("pizza"));

  await page.goto(`${BASE}/menu?category=burgers&sort=price_asc`, { waitUntil: "networkidle" });
  check("Menu: filtre catégorie", (await page.locator("article").count()) >= 2);
  check("Menu: tri prix", page.url().includes("sort=price_asc"));
  await page.screenshot({ path: ".artifacts/menu-desktop.png", fullPage: true });

  // ── Produit + options + panier ────────────────────────────────────────────
  await page.goto(`${BASE}/menu/pizza-margherita`, { waitUntil: "networkidle" });
  check("Produit: détail", await page.getByRole("heading", { name: "Pizza Margherita" }).isVisible());
  await page.getByRole("button", { name: /Grande/ }).click();
  await page.getByRole("button", { name: /Ajouter au panier/ }).click();
  await page.waitForTimeout(400);
  check("Panier: compteur", (await page.getByRole("button", { name: /Ouvrir le panier/ }).innerText()).includes("1"));
  await page.getByRole("button", { name: /Ouvrir le panier/ }).click();
  const cart = page.getByRole("dialog", { name: "Panier" });
  check("Panier: tiroir", await cart.isVisible());
  await cart.getByRole("button", { name: /Augmenter la quantité/ }).click();
  await page.waitForTimeout(250);
  check(
    "Panier: quantité 2",
    (await cart.innerText()).includes("2 article"),
  );
  await page.screenshot({ path: ".artifacts/cart-desktop.png" });

  // ── Checkout ──────────────────────────────────────────────────────────────
  await page.getByRole("link", { name: "Passer commande" }).click();
  await page.waitForURL(/\/commande$/);
  await page.getByLabel(/Nom du client/).fill("Awa Test E2E");
  await page.getByLabel(/Numéro de téléphone/).fill("+226 70 11 22 33");
  await page.getByLabel(/Adresse de livraison/).fill("Secteur 15, rue 12.34, portail bleu");
  await page.getByLabel(/Indications complémentaires/).fill("Appeler en arrivant.");

  // ── Géolocalisation facultative ───────────────────────────────────────────
  await page.getByRole("button", { name: /Partager ma position/ }).click();
  const confirmGeo = page.getByRole("button", { name: /Confirmer ma position/ });
  await confirmGeo.waitFor({ timeout: 15000 });
  const map = page.getByRole("region", { name: /position de livraison/i });
  await map.waitFor({ timeout: 15000 });
  check("Géolocalisation: carte affichée", await map.isVisible());
  await confirmGeo.click();
  check(
    "Géolocalisation: position confirmée",
    await page.getByText("Position confirmée").isVisible(),
  );
  await page.waitForTimeout(1500);
  check(
    "Géolocalisation: tuiles chargées",
    (await page.locator(".leaflet-tile-loaded").count()) > 0,
  );
  await page.screenshot({ path: ".artifacts/checkout-desktop.png", fullPage: true });
  await page.getByRole("button", { name: /Confirmer la commande/ }).click();
  await page.waitForURL(/\/commande\/[0-9a-f-]{36}/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  const confirmationText = await page.locator("body").innerText();
  check(
    "Commande: confirmation",
    confirmationText.toLocaleLowerCase("fr").includes("commande confirmée"),
  );
  const orderNumber = (confirmationText.match(/SR-\d{6}-\d{4}/) || [])[0];
  check("Commande: numéro", Boolean(orderNumber), orderNumber || "introuvable");
  const token = page.url().split("/").pop();
  await page.screenshot({ path: ".artifacts/order-confirmation.png", fullPage: true });

  // ── Historique local + API ────────────────────────────────────────────────
  await page.goto(`${BASE}/commandes`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  check("Historique: commande listée", (await page.locator("body").innerText()).includes(orderNumber || "SR-"));
  const historyResponse = await page.request.get(`${BASE}/api/orders/history?tokens=${token}`);
  const historyJson = await historyResponse.json();
  check("API historique", historyJson.orders?.length === 1 && historyJson.orders[0].order_number === orderNumber);
  check(
    "API suivi: téléphone masqué",
    Boolean(historyJson.orders?.[0]?.phone_masked) && !historyJson.orders[0].phone_masked.includes("11 22"),
  );

  // ── Retrait sur place ─────────────────────────────────────────────────────
  await page.goto(`${BASE}/menu/club-sandwich`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Ajouter au panier/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Ouvrir le panier/ }).click();
  await page.getByRole("link", { name: "Passer commande" }).click();
  await page.waitForURL(/\/commande$/);
  await page.getByRole("button", { name: /Retrait sur place/ }).click();
  await page.getByLabel(/Nom du client/).fill("Boukary Retrait");
  await page.getByLabel(/Numéro de téléphone/).fill("+226 76 55 44 33");
  await page.getByRole("button", { name: /Confirmer la commande/ }).click();
  await page.waitForURL(/\/commande\/[0-9a-f-]{36}/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  const pickupText = await page.locator("body").innerText();
  check(
    "Retrait: commande confirmée",
    pickupText.toLocaleLowerCase("fr").includes("commande confirmée"),
  );
  check("Retrait: sans frais de livraison", pickupText.includes("Retrait sur place"));

  // ── Admin: auth SEO ───────────────────────────────────────────────────────
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  check("Admin: protégé", page.url().includes("/admin/login"));
  await page.locator('input[name="password"]').fill("mauvais-mot-de-passe");
  await page.getByRole("button", { name: /Se connecter/ }).click();
  await page.waitForTimeout(700);
  check("Admin: mauvais mot de passe refusé", (await page.locator("body").innerText()).includes("incorrect"));
  await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /Se connecter/ }).click();
  await page.waitForURL(/\/admin$/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.getByText("Tableau de bord").first().waitFor({ timeout: 15000 });
  check("Admin: tableau de bord", (await page.locator("body").innerText()).includes("Tableau de bord"));
  await page.screenshot({ path: ".artifacts/admin-dashboard.png", fullPage: true });

  // ── Admin: commande → statut acceptée ─────────────────────────────────────
  await page.goto(`${BASE}/admin/commandes`, { waitUntil: "networkidle" });
  const orderCard = page.locator("li").filter({ hasText: orderNumber || "SR-" }).first();
  await orderCard.waitFor({ timeout: 15000 });
  check("Admin: commande présente", await orderCard.isVisible());
  check(
    "Admin: position GPS disponible",
    await orderCard.getByRole("link", { name: /position GPS/i }).isVisible(),
  );
  const adminOrdersResponse = await page.request.get(`${BASE}/api/admin/orders`);
  const adminOrdersJson = await adminOrdersResponse.json();
  const adminOrder = (adminOrdersJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Admin: coordonnées enregistrées",
    Math.abs((adminOrder?.delivery_latitude ?? 0) - 12.3714) < 0.001 &&
      Math.abs((adminOrder?.delivery_longitude ?? 0) - -1.5197) < 0.001,
    adminOrder
      ? `${adminOrder.delivery_latitude}, ${adminOrder.delivery_longitude}`
      : "commande introuvable",
  );
  await orderCard.getByRole("button", { name: "Accepter" }).click();
  await page
    .waitForFunction(
      (number) => {
        const items = Array.from(document.querySelectorAll("li"));
        const card = items.find((item) => item.textContent?.includes(number));
        return Boolean(card && /acceptée/i.test(card.textContent ?? ""));
      },
      orderNumber,
      { timeout: 10000 },
    )
    .catch(() => {});
  check(
    "Admin: statut accepté",
    /acceptée/i.test(await orderCard.innerText()),
  );
  await page.screenshot({ path: ".artifacts/admin-orders.png", fullPage: true });

  // ── Client voit le nouveau statut ─────────────────────────────────────────
  await page.goto(`${BASE}/commande/${token}`, { waitUntil: "networkidle" });
  check("Suivi client: statut à jour", (await page.locator("body").innerText()).includes("Acceptée"));

  // ── Admin: gestion des livreurs ───────────────────────────────────────────
  await page.goto(`${BASE}/admin/livreurs`, { waitUntil: "networkidle" });
  check(
    "Admin: Gestion des livreurs",
    (await page.locator("body").innerText()).includes("Gestion des livreurs"),
  );
  check(
    "Admin: aucun livreur au départ",
    (await page.locator("body").innerText()).includes("Aucun livreur enregistré"),
  );
  await page.locator('form input[name="firstName"]').fill("Moussa");
  await page.locator('form input[name="lastName"]').fill("Test E2E");
  await page.locator('form input[name="whatsappNumber"]').fill("+226 70 00 11 22");
  await page.locator('form input[name="identityNumber"]').fill("B1234567");
  await page.getByRole("button", { name: /Ajouter le livreur/ }).click();
  await page.waitForURL(/\/admin\/livreurs\?saved=1/, { timeout: 15000 });
  let driversText = await page.locator("body").innerText();
  check("Admin: livreur créé", driversText.includes("Moussa Test E2E"));
  check("Admin: numéro WhatsApp affiché", driversText.includes("+22670001122"));
  check(
    "Admin: pièce d'identité masquée",
    driversText.includes("CNIB") && !driversText.includes("B1234567"),
  );
  check(
    "Admin: lien WhatsApp du livreur",
    await page
      .getByRole("link", { name: "Ouvrir WhatsApp pour Moussa Test E2E" })
      .isVisible(),
  );
  await page.screenshot({ path: ".artifacts/admin-drivers.png", fullPage: true });

  await page.getByRole("link", { name: "Modifier Moussa Test E2E" }).click();
  await page.waitForURL(/\/admin\/livreurs\?edit=/, { timeout: 15000 });
  await page.locator('form input[name="lastName"]').fill("Test E2E Modifié");
  await page.getByRole("button", { name: /Enregistrer les modifications/ }).click();
  await page.waitForURL(/\/admin\/livreurs\?saved=1/, { timeout: 15000 });
  check(
    "Admin: livreur modifié",
    (await page.locator("body").innerText()).includes("Moussa Test E2E Modifié"),
  );

  await page.getByRole("button", { name: "Désactiver Moussa Test E2E Modifié" }).click();
  await page
    .getByRole("button", { name: "Activer Moussa Test E2E Modifié" })
    .waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "networkidle" });
  check(
    "Admin: livreur désactivé",
    (await page.locator("body").innerText()).toLocaleLowerCase("fr").includes("désactivé"),
  );
  await page.getByRole("button", { name: "Activer Moussa Test E2E Modifié" }).click();
  await page
    .getByRole("button", { name: "Désactiver Moussa Test E2E Modifié" })
    .waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "networkidle" });
  check(
    "Admin: livreur réactivé",
    await page.getByRole("link", { name: "Ouvrir WhatsApp pour Moussa Test E2E Modifié" }).isVisible(),
  );

  // ── Admin: statut Prête puis transmission WhatsApp ────────────────────────
  await page.goto(`${BASE}/admin/commandes`, { waitUntil: "networkidle" });
  await orderCard.waitFor({ timeout: 15000 });
  await orderCard.getByRole("button", { name: "Lancer la préparation" }).click();
  await orderCard.getByRole("button", { name: "Marquer prête" }).waitFor({ timeout: 10000 });
  check(
    "Admin: statut en préparation",
    await orderCard.getByRole("button", { name: "Marquer prête" }).isVisible(),
  );

  await orderCard.getByRole("button", { name: "Marquer prête" }).click();
  await orderCard
    .getByRole("button", { name: "Envoyer en livraison" })
    .waitFor({ timeout: 10000 });
  check(
    "Admin: statut prêt",
    await orderCard.getByRole("button", { name: "Envoyer en livraison" }).isVisible(),
  );

  await orderCard.getByRole("button", { name: "Envoyer en livraison" }).click();
  await orderCard.getByRole("button", { name: "Marquer livrée" }).waitFor({ timeout: 10000 });
  check(
    "Admin: statut en livraison",
    await orderCard.getByRole("button", { name: "Marquer livrée" }).isVisible(),
  );
  await orderCard
    .getByRole("button", { name: /À transmettre/i })
    .first()
    .waitFor({ timeout: 10000 });
  check(
    "Admin: marqueur à transmettre",
    await orderCard.getByRole("button", { name: /À transmettre/i }).first().isVisible(),
  );

  const driverSelect = orderCard.getByLabel("Livreur sélectionné");
  const driverValue = await driverSelect
    .locator("option", { hasText: "Moussa Test E2E Modifié" })
    .getAttribute("value");
  await driverSelect.selectOption(driverValue);
  await page.waitForTimeout(700);
  const assignedJson = await (await page.request.get(`${BASE}/api/admin/orders`)).json();
  const assignedOrder = (assignedJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Admin: livreur associé",
    assignedOrder?.driver_name === "Moussa Test E2E Modifié" &&
      !assignedOrder?.dispatched_at,
    assignedOrder?.driver_name ?? "non associé",
  );

  const popupPromise = page.waitForEvent("popup");
  await orderCard
    .getByRole("button", { name: /Envoyer au livreur sur WhatsApp/ })
    .click();
  const popup = await popupPromise;
  await popup.waitForURL(/api\.whatsapp\.com/, { timeout: 15000 }).catch(() => {});
  const whatsappUrl = popup.url();
  check(
    "WhatsApp: numéro du livreur",
    whatsappUrl.startsWith("https://api.whatsapp.com/send/?phone=22670001122"),
    whatsappUrl.split("?")[0],
  );
  const whatsappMessage = decodeURIComponent(whatsappUrl.split("text=")[1] ?? "");
  check(
    "WhatsApp: message complet",
    whatsappMessage.includes(orderNumber || "SR-") &&
      whatsappMessage.includes("Awa Test E2E") &&
      whatsappMessage.includes("+226 70 11 22 33") &&
      /Pizza Margherita/i.test(whatsappMessage) &&
      whatsappMessage.includes("FCFA") &&
      whatsappMessage.includes("Appeler en arrivant"),
    whatsappMessage.slice(0, 120),
  );
  check(
    "WhatsApp: lien Google Maps",
    whatsappMessage.includes("google.com/maps") && whatsappMessage.includes("12.3714"),
  );
  check(
    "WhatsApp: identité du livreur non incluse",
    !whatsappMessage.includes("B1234567") && !whatsappMessage.includes("CNIB"),
  );
  const confirmationMatch = whatsappMessage.match(
    /https?:\/\/[^\s]+\/livraison\/[0-9a-f-]{36}/i,
  );
  check(
    "WhatsApp: lien CONFIRMER LA LIVRAISON",
    Boolean(confirmationMatch) && whatsappMessage.includes("CONFIRMER LA LIVRAISON"),
    confirmationMatch?.[0] ?? "lien absent",
  );
  check(
    "WhatsApp: mise en forme professionnelle",
    whatsappMessage.includes("SPEED REPAS — NOUVELLE LIVRAISON") &&
      whatsappMessage.includes("INFORMATIONS CLIENT") &&
      whatsappMessage.includes("ADRESSE DE LIVRAISON") &&
      whatsappMessage.includes("DÉTAIL DE LA COMMANDE") &&
      whatsappMessage.includes("CONFIRMATION DE LIVRAISON") &&
      whatsappMessage.includes("TOTAL") &&
      whatsappMessage.includes("━━━━━━━━━━━━━━━━") &&
      whatsappMessage.includes("Merci de travailler avec SPEED REPAS"),
  );
  check(
    "WhatsApp: retours à la ligne conservés",
    whatsappMessage.split("\n").length >= 20,
    `${whatsappMessage.split("\n").length} lignes`,
  );
  const confirmationPath = confirmationMatch
    ? new URL(confirmationMatch[0]).pathname
    : "";
  await popup.close();
  await orderCard
    .getByRole("button", { name: /Transmise/i })
    .first()
    .waitFor({ timeout: 10000 });
  check(
    "Admin: transmission marquée",
    /transmise/i.test(await orderCard.innerText()),
  );

  const dispatchedResponse = await page.request.get(`${BASE}/api/admin/orders`);
  const dispatchedJson = await dispatchedResponse.json();
  const dispatchedOrder = (dispatchedJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Admin: transmission enregistrée",
    Boolean(dispatchedOrder?.dispatched_at) &&
      dispatchedOrder?.driver_name === "Moussa Test E2E Modifié",
    dispatchedOrder?.dispatched_at ?? "absente",
  );

  // ── Confidentialité: le suivi public n'expose jamais le livreur ───────────
  await page.goto(`${BASE}/commande/${token}`, { waitUntil: "networkidle" });
  const trackingText = await page.locator("body").innerText();
  check("Suivi client: en livraison", trackingText.includes("En livraison"));
  check(
    "Suivi client: étape prête affichée",
    trackingText.includes("Prête"),
  );
  check(
    "Suivi client: livreur et identité masqués",
    !trackingText.includes("Moussa") &&
      !trackingText.includes("70 00 11 22") &&
      !trackingText.includes("B1234567"),
  );
  const publicJson = await (await page.request.get(`${BASE}/api/orders/${token}`)).json();
  check(
    "API suivi: aucune donnée livreur",
    !("driver_name" in publicJson) &&
      !("driver_id" in publicJson) &&
      !("dispatched_at" in publicJson),
    Object.keys(publicJson).join(", "),
  );

  // ── Espace livreur: ouverture du lien sans confirmation automatique ───────
  const driverPage = await context.newPage();
  await driverPage.setViewportSize({ width: 390, height: 844 });
  driverPage.on("dialog", (dialog) => dialog.accept());

  const invalidLink = await driverPage.goto(
    `${BASE}/livraison/00000000-0000-4000-8000-000000000000`,
    { waitUntil: "networkidle" },
  );
  check("Livreur: jeton inconnu refusé (404)", invalidLink?.status() === 404, String(invalidLink?.status()));

  const driverLinkResponse = await driverPage.goto(`${BASE}${confirmationPath}`, {
    waitUntil: "networkidle",
  });
  check("Livreur: page de confirmation accessible", driverLinkResponse?.status() === 200);
  let driverText = await driverPage.locator("body").innerText();
  check(
    "Livreur: numéro de commande affiché",
    driverText.includes(orderNumber || "SR-"),
  );
  check(
    "Livreur: résumé de la livraison",
    driverText.includes("Awa Test E2E") &&
      driverText.includes("Secteur 15") &&
      driverText.includes("Appeler en arrivant") &&
      driverText.includes("FCFA"),
  );
  const confirmButton = driverPage.getByRole("button", {
    name: "Confirmer que la livraison est effectuée",
  });
  check("Livreur: bouton de confirmation visible", await confirmButton.isVisible());
  await driverPage.screenshot({ path: ".artifacts/livreur-confirmation.png", fullPage: true });

  // Ouvrir / recharger le lien ne doit jamais confirmer la livraison.
  await driverPage.reload({ waitUntil: "networkidle" });
  const afterOpenResponse = await page.request.get(`${BASE}/api/admin/orders`);
  const afterOpenJson = await afterOpenResponse.json();
  const afterOpenOrder = (afterOpenJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Livreur: ouverture du lien ne confirme pas",
    afterOpenOrder?.status === "delivering" &&
      !afterOpenOrder?.delivery_confirmed_at &&
      Boolean(afterOpenOrder?.delivery_confirmation_token),
  );
  check(
    "Livreur: identité du livreur non exposée",
    !(await driverPage.locator("body").innerText()).includes("B1234567"),
  );

  // L'administrateur reste sur son tableau de bord pendant la confirmation.
  await page.goto(`${BASE}/admin/commandes`, { waitUntil: "networkidle" });

  // ── Confirmation volontaire par clic sur le bouton ────────────────────────
  await driverPage
    .getByRole("button", { name: "Confirmer que la livraison est effectuée" })
    .click();
  await driverPage
    .getByRole("heading", { name: "Livraison confirmée" })
    .waitFor({ timeout: 15000 });
  driverText = await driverPage.locator("body").innerText();
  check("Livreur: confirmation affichée", driverText.includes("Livraison confirmée"));
  check(
    "Livreur: bouton retiré après confirmation",
    (await driverPage
      .getByRole("button", { name: "Confirmer que la livraison est effectuée" })
      .count()) === 0,
  );
  await driverPage.screenshot({ path: ".artifacts/livreur-confirmee.png", fullPage: true });

  const confirmedResponse = await page.request.get(`${BASE}/api/admin/orders`);
  const confirmedJson = await confirmedResponse.json();
  const confirmedOrder = (confirmedJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Admin: statut passé à Livrée",
    confirmedOrder?.status === "delivered",
    confirmedOrder?.status ?? "introuvable",
  );
  check(
    "Admin: date de confirmation enregistrée",
    Boolean(confirmedOrder?.delivery_confirmed_at),
    confirmedOrder?.delivery_confirmed_at ?? "absente",
  );
  check(
    "Admin: livreur identifié",
    confirmedOrder?.driver_name === "Moussa Test E2E Modifié" &&
      confirmedOrder?.driver_id === assignedOrder?.driver_id,
  );
  check(
    "Admin: événement Livrée ajouté",
    (confirmedOrder?.events ?? []).some((event) => event.status === "delivered"),
  );
  const firstConfirmedAt = confirmedOrder?.delivery_confirmed_at;

  // ── Notification administrateur (persistée + temps réel) ──────────────────
  await page
    .getByRole("button", { name: "Voir la commande" })
    .waitFor({ timeout: 15000 })
    .catch(() => {});
  const toastVisible = await page
    .getByRole("button", { name: "Voir la commande" })
    .isVisible()
    .catch(() => false);
  check("Admin: notification en temps réel affichée", toastVisible);
  if (toastVisible) {
    const toastText = await page
      .locator("text=Livraison effectuée avec succès !")
      .first()
      .locator("..")
      .locator("..")
      .innerText()
      .catch(() => "");
    check(
      "Admin: contenu de la notification",
      toastText.includes(orderNumber || "SR-") &&
        toastText.includes("Awa Test E2E") &&
        toastText.includes("Moussa Test E2E Modifié") &&
        toastText.includes("FCFA"),
      toastText.slice(0, 160),
    );
    await page
      .getByRole("button", { name: "Fermer la notification" })
      .click()
      .catch(() => {});
  }

  const notificationsJson = await (
    await page.request.get(`${BASE}/api/admin/notifications`)
  ).json();
  const deliveryNotification = (notificationsJson.notifications ?? []).find(
    (notification) => notification.order_number === orderNumber,
  );
  check(
    "Admin: notification enregistrée dans l'historique",
    Boolean(deliveryNotification) &&
      deliveryNotification.title === "Livraison effectuée avec succès !" &&
      deliveryNotification.customer_name === "Awa Test E2E" &&
      deliveryNotification.driver_name === "Moussa Test E2E Modifié" &&
      deliveryNotification.amount_fcfa === confirmedOrder?.total_fcfa &&
      Boolean(deliveryNotification.delivered_at),
    JSON.stringify(deliveryNotification ?? {}).slice(0, 160),
  );
  check(
    "Admin: notification non lue",
    deliveryNotification?.is_read === false,
    JSON.stringify(deliveryNotification ?? {}),
  );

  await page.getByRole("button", { name: "Notifications" }).click();
  const historyPanel = page.locator("text=Livraison effectuée avec succès !");
  await historyPanel.first().waitFor({ timeout: 10000 });
  const historyPanelText = await page.locator("body").innerText();
  check(
    "Admin: historique consultable après absence",
    historyPanelText.includes(deliveryNotification?.order_number ?? "SR-") &&
      historyPanelText.includes("Moussa Test E2E Modifié"),
  );
  await page.getByRole("button", { name: "Tout lire" }).click();
  await page.waitForTimeout(1000);
  const readJson = await (
    await page.request.get(`${BASE}/api/admin/notifications`)
  ).json();
  const readNotification = (readJson.notifications ?? []).find(
    (notification) => notification.id === deliveryNotification?.id,
  );
  check("Admin: notification marquée comme lue", readNotification?.is_read === true);
  await page.screenshot({ path: ".artifacts/admin-notifications.png", fullPage: true });

  // Double confirmation impossible : le lien ne propose plus le bouton.
  await driverPage.reload({ waitUntil: "networkidle" });
  driverText = await driverPage.locator("body").innerText();
  check(
    "Livreur: double confirmation impossible",
    driverText.includes("Livraison confirmée") &&
      (await driverPage
        .getByRole("button", { name: "Confirmer que la livraison est effectuée" })
        .count()) === 0,
  );
  const replayJson = await (await page.request.get(`${BASE}/api/admin/orders`)).json();
  const replayOrder = (replayJson.orders ?? []).find(
    (item) => item.order_number === orderNumber,
  );
  check(
    "Admin: date de confirmation inchangée",
    replayOrder?.delivery_confirmed_at === firstConfirmedAt,
  );

  // ── Tableau de bord admin actualisé ───────────────────────────────────────
  await page.goto(`${BASE}/admin/commandes`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Livrées \(/ }).click();
  const deliveredCard = page.locator("li").filter({ hasText: orderNumber || "SR-" }).first();
  await deliveredCard.waitFor({ timeout: 15000 });
  check(
    "Admin: commande livrée avec livreur identifié",
    /confirmée par Moussa Test E2E Modifié/i.test(await deliveredCard.innerText()),
  );
  await deliveredCard.getByRole("button", { name: "Voir le détail" }).click();
  await page
    .getByText("Livraison confirmée par le livreur")
    .waitFor({ timeout: 10000 });
  const deliveredDetail = await deliveredCard.innerText();
  check(
    "Admin: détail de confirmation affiché",
    deliveredDetail.includes("Confirmée le") &&
      deliveredDetail.includes("Moussa Test E2E Modifié") &&
      deliveredDetail.includes("Date et heure enregistrées"),
  );
  await page.screenshot({ path: ".artifacts/admin-delivery-confirmed.png", fullPage: true });

  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  const dashboardOrder = page
    .locator("li")
    .filter({ hasText: orderNumber || "SR-" })
    .first();
  await dashboardOrder.waitFor({ timeout: 15000 });
  check(
    "Admin: tableau de bord à jour",
    /livrée/i.test(await dashboardOrder.innerText()),
    await dashboardOrder.innerText(),
  );

  // Le suivi client reflète « Livrée » sans jamais exposer le livreur.
  await page.goto(`${BASE}/commande/${token}`, { waitUntil: "networkidle" });
  const deliveredTracking = await page.locator("body").innerText();
  check("Suivi client: statut Livrée", deliveredTracking.includes("Livrée"));
  check(
    "Suivi client: toujours aucune donnée livreur",
    !deliveredTracking.includes("Moussa") && !deliveredTracking.includes("B1234567"),
  );
  await driverPage.close();

  // ── Admin: suppression du livreur ─────────────────────────────────────────
  await page.goto(`${BASE}/admin/livreurs`, { waitUntil: "networkidle" });
  const driverRow = page
    .locator("li")
    .filter({ hasText: "Moussa Test E2E Modifié" })
    .first();
  await driverRow.getByRole("button", { name: "Supprimer Moussa Test E2E Modifié" }).click();
  await page.waitForURL(/\/admin\/livreurs\?deleted=1/, { timeout: 15000 });
  check(
    "Admin: livreur supprimé",
    !(await page.locator("body").innerText()).includes("Moussa Test E2E Modifié"),
  );

  // ── Admin: création + suppression produit ─────────────────────────────────
  await page.goto(`${BASE}/admin/produits/nouveau`, { waitUntil: "networkidle" });
  await page.locator('input[name="name"]').fill("Test E2E Pizza");
  await page.locator('input[name="priceFcfa"]').fill("3900");
  await page.locator('textarea[name="description"]').fill("Produit de test automatisé, supprimé après vérification.");
  await page.getByRole("button", { name: /Créer le produit/ }).click();
  await page.waitForURL(/\/admin\/produits\/[0-9a-f-]+\?created=1/, { timeout: 15000 });
  check("Admin: produit créé", (await page.locator("body").innerText()).includes("Test E2E Pizza"));
  const createdId = page.url().split("/produits/")[1].split("?")[0];
  await page.goto(`${BASE}/menu/test-e2e-pizza`, { waitUntil: "networkidle" });
  check("Admin: produit publié sur le site", (await page.locator("body").innerText()).includes("Test E2E Pizza"));
  await page.goto(`${BASE}/admin/produits/${createdId}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Supprimer ce produit/ }).click();
  await page.waitForURL(/\/admin\/produits\?deleted=1/, { timeout: 15000 });
  check("Admin: produit supprimé", (await page.locator("body").innerText()).includes("Produit supprimé"));
  const deletedPage = await page.request.get(`${BASE}/menu/test-e2e-pizza`);
  check("Admin: page produit supprimée = 404", deletedPage.status() === 404, String(deletedPage.status()));

  // ── Admin: catégories (création, modification, suppression) ───────────────
  await page.goto(`${BASE}/admin/categories`, { waitUntil: "networkidle" });
  check("Admin: Catégories", (await page.locator("body").innerText()).includes("Catégories"));
  await page.locator('form input[name="name"]').fill("Test E2E Catégorie");
  await page.getByRole("button", { name: /Créer la catégorie/ }).click();
  await page.waitForURL(/\/admin\/categories\?saved=1/, { timeout: 15000 });
  check(
    "Admin: catégorie créée",
    (await page.locator("body").innerText()).includes("Test E2E Catégorie"),
  );
  await page.getByRole("link", { name: "Modifier Test E2E Catégorie" }).click();
  await page.waitForURL(/\/admin\/categories\?edit=/, { timeout: 15000 });
  await page.locator('form input[name="name"]').fill("Test E2E Catégorie Modifiée");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.waitForURL(/\/admin\/categories\?saved=1/, { timeout: 15000 });
  check(
    "Admin: catégorie modifiée",
    (await page.locator("body").innerText()).includes("Test E2E Catégorie Modifiée"),
  );
  const categoryRow = page.locator("li").filter({ hasText: "Test E2E Catégorie Modifiée" }).first();
  await categoryRow.getByRole("button", { name: "Supprimer" }).click();
  await page.waitForURL(/\/admin\/categories\?deleted=1/, { timeout: 15000 });
  check(
    "Admin: catégorie supprimée",
    !(await page.locator("body").innerText()).includes("Test E2E Catégorie Modifiée"),
  );

  // ── Admin: bannières (création + suppression) ─────────────────────────────
  await page.goto(`${BASE}/admin/promotions`, { waitUntil: "networkidle" });
  check("Admin: Bannières & offres", (await page.locator("body").innerText()).includes("Bannières & offres"));
  await page.locator('form input[name="title"]').fill("Bannière test E2E");
  await page.getByRole("button", { name: /Créer la bannière/ }).click();
  await page.waitForURL(/\/admin\/promotions\?saved=1/, { timeout: 15000 });
  check(
    "Admin: bannière créée",
    (await page.locator("body").innerText()).includes("Bannière test E2E"),
  );
  const promotionCard = page
    .locator("article")
    .filter({ hasText: "Bannière test E2E" })
    .first();
  await promotionCard.getByRole("button", { name: "Supprimer" }).click();
  await page.waitForURL(/\/admin\/promotions\?deleted=1/, { timeout: 15000 });
  check(
    "Admin: bannière supprimée",
    !(await page.locator("body").innerText()).includes("Bannière test E2E"),
  );

  // ── Admin: réglages persistés ─────────────────────────────────────────────
  await page.goto(`${BASE}/admin/reglages`, { waitUntil: "networkidle" });
  check("Admin: Réglages", (await page.locator("body").innerText()).includes("Réglages"));
  const settingsHours = page.locator('input[name="restaurantHours"]');
  await settingsHours.fill("Tous les jours, 09h – 23h");
  await page.getByRole("button", { name: /Enregistrer les réglages/ }).click();
  await page.getByText("Réglages enregistrés.").waitFor({ timeout: 15000 });
  await page.reload({ waitUntil: "networkidle" });
  check(
    "Admin: réglages persistés",
    (await page.locator('input[name="restaurantHours"]').inputValue()) === "Tous les jours, 09h – 23h",
  );
  await page.screenshot({ path: ".artifacts/admin-settings.png", fullPage: true });

  // ── Navigation mobile ─────────────────────────────────────────────────────
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: "networkidle" });
  const mobileNav = page.getByRole("navigation", { name: "Navigation mobile" });
  await mobileNav.getByRole("link", { name: "Menu" }).click();
  await page.waitForURL(/\/menu$/, { timeout: 15000 });
  check("Mobile: navigation vers le menu", page.url().endsWith("/menu"));
  await mobileNav.getByRole("link", { name: "Commandes" }).click();
  await page.waitForURL(/\/commandes$/, { timeout: 15000 });
  check("Mobile: navigation vers les commandes", page.url().endsWith("/commandes"));
  await page.setViewportSize({ width: 1440, height: 1000 });

  // ── Pages légales + 404 ───────────────────────────────────────────────────
  for (const path of ["/mentions-legales", "/confidentialite"]) {
    const response = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    check(`Page ${path}`, response?.status() === 200);
  }
  const notFound = await page.goto(`${BASE}/page-inexistante`, { waitUntil: "networkidle" });
  check("404 personnalisé", notFound?.status() === 404);

  // ── SEO ───────────────────────────────────────────────────────────────────
  const robots = await page.request.get(`${BASE}/robots.txt`);
  check("robots.txt", robots.ok() && (await robots.text()).includes("Sitemap:"));
  const sitemap = await page.request.get(`${BASE}/sitemap.xml`);
  const sitemapText = await sitemap.text();
  check("sitemap.xml", sitemap.ok() && sitemapText.includes("/menu/pizza-margherita"));

  // ── Console errors ────────────────────────────────────────────────────────
  const meaningful = consoleErrors.filter(
    (message) => !message.includes("favicon") && !message.includes("Download the React DevTools"),
  );
  check(
    "Aucune erreur console",
    meaningful.length === 0,
    [...meaningful.slice(0, 3), ...notFoundUrls.slice(0, 3)].join(" | "),
  );
} catch (error) {
  check("Script E2E complet", false, error instanceof Error ? error.message : String(error));
  await page.screenshot({ path: ".artifacts/e2e-failure.png", fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

const failed = results.filter((result) => !result.ok);
fs.writeFileSync(".artifacts/e2e-results.json", JSON.stringify(results, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} vérifications réussies`);
if (failed.length) {
  console.log("Échecs :", failed.map((result) => result.name).join(", "));
  process.exit(1);
}
