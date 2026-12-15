-- Speed Repas — contenu de base (sans produits inventés).
-- Les catégories, bannières et paramètres sont modifiables depuis l'admin.
-- Ajoutez ensuite vos vrais produits depuis /admin/produits.

insert into public.categories (slug, name, image_url, sort_order, is_active) values
  ('pizzas', 'Pizzas', '/images/food/pizza.jpg', 1, true),
  ('burgers', 'Burgers', '/images/food/burger.jpg', 2, true),
  ('sandwichs', 'Sandwichs', '/images/food/sandwich.jpg', 3, true),
  ('poulet', 'Poulet', '/images/food/chicken.jpg', 4, true),
  ('accompagnements', 'Accompagnements', '/images/food/sides.jpg', 5, true),
  ('boissons', 'Boissons', '/images/food/drinks.jpg', 6, true),
  ('desserts', 'Desserts', '/images/food/desserts.jpg', 7, true)
on conflict (slug) do update set
  name = excluded.name,
  image_url = excluded.image_url,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.promotions (title, subtitle, badge, image_url, cta_label, cta_href, placement, theme, sort_order, is_active) values
  (
    'Le goût qui arrive avant la faim',
    'Pizzas, burgers et poulets généreux, préparés à la commande et livrés chez vous.',
    'Livraison à Ouagadougou',
    '/images/food/hero-pizza.jpg',
    'Commander maintenant',
    '/menu',
    'hero',
    'dark',
    1,
    true
  ),
  (
    'Votre pause déjeuner, sans la file d''attente',
    'Choisissez vos plats, commandez en quelques secondes, on s''occupe du reste.',
    'Rapide & simple',
    '/images/food/hero-burger.jpg',
    'Voir le menu',
    '/menu',
    'hero',
    'dark',
    2,
    true
  ),
  (
    'Et si ce soir, on se faisait plaisir ?',
    'Un dîner généreux, bien chaud, livré directement à votre porte.',
    'Tous les jours',
    '/images/food/hero-chicken.jpg',
    'Découvrir la carte',
    '/menu',
    'hero',
    'dark',
    3,
    true
  ),
  (
    'Des menus pensés pour les grandes faims',
    'Retrouvez les offres du moment et les formats à partager dans notre carte.',
    'Offres du moment',
    '/images/food/promo.jpg',
    'Voir les offres',
    '/offres',
    'offer',
    'leaf',
    1,
    true
  )
on conflict do nothing;

insert into public.delivery_zones (name, fee_fcfa, is_active, sort_order) values
  ('Centre-ville', 1000, true, 1),
  ('Ouaga 2000', 1500, true, 2),
  ('Tampouy', 1500, true, 3),
  ('Dassasgho', 1000, true, 4),
  ('Kossodo', 2000, true, 5)
on conflict (name) do update set
  fee_fcfa = excluded.fee_fcfa,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

insert into public.store_settings (
  id, delivery_fee_fcfa, free_delivery_threshold_fcfa,
  restaurant_phone, restaurant_address, restaurant_hours,
  instagram_url, whatsapp_url
) values (
  1, 1000, 20000, '', 'Ouagadougou, Burkina Faso', '', '', ''
)
on conflict (id) do update set
  restaurant_address = excluded.restaurant_address;
