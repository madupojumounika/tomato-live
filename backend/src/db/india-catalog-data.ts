export interface SeedCustomizationGroup {
  group: string;
  required?: boolean;
  options: Array<{ label: string; priceDeltaCents: number }>;
}

export interface SeedMenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  prepMinutes: number;
  isVeg: boolean;
  imageUrl: string;
  customizations: SeedCustomizationGroup[];
}

export interface SeedRestaurant {
  id: string;
  ownerUserId: string;
  name: string;
  city: string;
  description: string;
  cuisine: string;
  address: string;
  lat: number;
  lng: number;
  avgPrepMinutes: number;
  rating: number;
  reviewCount: number;
  operatingHours: string;
  minOrderCents: number;
  deliveryFeeCents: number;
  promoBadge: string | null;
  deliveryTimeLabel: string;
  coverImageUrl: string;
  logoUrl: string;
  items: SeedMenuItem[];
}

const OWNER_1 = '00000000-0000-4000-8000-000000000003';
const OWNER_2 = '00000000-0000-4000-8000-000000000004';

const rid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const mid = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const SIZE_PIZZA: SeedCustomizationGroup[] = [
  {
    group: 'Crust Size',
    required: true,
    options: [
      { label: 'Regular 9"', priceDeltaCents: 0 },
      { label: 'Medium 11"', priceDeltaCents: 9000 },
      { label: 'Large 13"', priceDeltaCents: 16000 }
    ]
  },
  {
    group: 'Cheese Add-On',
    required: false,
    options: [
      { label: 'Standard Fresh Mozzarella', priceDeltaCents: 0 },
      { label: 'Extra Burrata & Basil Oil', priceDeltaCents: 6500 }
    ]
  }
];

const PORTION_BIRYANI: SeedCustomizationGroup[] = [
  {
    group: 'Handi Portion',
    required: true,
    options: [
      { label: 'Solo Bowl (550g)', priceDeltaCents: 0 },
      { label: 'Royal Jumbo (850g + Mirchi Ka Salan)', priceDeltaCents: 14000 }
    ]
  },
  {
    group: 'Spice Level',
    required: false,
    options: [
      { label: 'Classic Medium', priceDeltaCents: 0 },
      { label: 'Double Masala', priceDeltaCents: 2000 }
    ]
  }
];

const DOSA_BUTTER: SeedCustomizationGroup[] = [
  {
    group: 'Roast Style',
    required: false,
    options: [
      { label: 'Crisp Classic', priceDeltaCents: 0 },
      { label: 'Extra Pure Ghee + Gunpowder Podi', priceDeltaCents: 2500 }
    ]
  }
];

const BURGER_STACK: SeedCustomizationGroup[] = [
  {
    group: 'Patty & Meal',
    required: false,
    options: [
      { label: 'Burger Only', priceDeltaCents: 0 },
      { label: 'Double Patty + Peri-Peri Fries', priceDeltaCents: 11000 }
    ]
  }
];

const RAMEN_SPICE: SeedCustomizationGroup[] = [
  {
    group: 'Broth Richness',
    required: false,
    options: [
      { label: 'House Standard', priceDeltaCents: 0 },
      { label: 'Extra Ajitsuke Egg + Chili Oil', priceDeltaCents: 6000 }
    ]
  }
];

type RawDish = [
  name: string,
  description: string,
  category: string,
  priceCents: number,
  prepMinutes: number,
  isVeg: boolean,
  imageUrl: string,
  customizations?: SeedCustomizationGroup[],
  explicitId?: string
];

function buildItems(startIndex: number, raw: RawDish[]): SeedMenuItem[] {
  return raw.map((d, idx) => ({
    id: d[8] ?? mid(startIndex + idx),
    name: d[0],
    description: d[1],
    category: d[2],
    priceCents: d[3],
    prepMinutes: d[4],
    isVeg: d[5],
    imageUrl: d[6],
    customizations: d[7] ?? []
  }));
}

export const INDIA_DEMO_RESTAURANTS: SeedRestaurant[] = [
  {
    id: rid(1),
    ownerUserId: OWNER_1,
    name: 'Napoli Stone Oven',
    city: 'Hyderabad',
    description: 'Neapolitan wood-fired sourdough pizzas, blistered crusts, and handmade pastas.',
    cuisine: 'Pizza • Italian',
    address: 'Road No. 12, Banjara Hills, Hyderabad',
    lat: 17.4126,
    lng: 78.4482,
    avgPrepMinutes: 14,
    rating: 4.6,
    reviewCount: 412,
    operatingHours: '11:00 AM - 11:45 PM',
    minOrderCents: 19900,
    deliveryFeeCents: 3500,
    promoBadge: '20% OFF',
    deliveryTimeLabel: '25-32 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-01?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-01?_a=BAMASyX00',
    items: buildItems(100, [
      ['Double Margherita Wood-Fired Pizza', 'San Marzano tomato passata, buffalo mozzarella, and fresh basil.', 'Pizza', 34900, 12, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-001?_a=BAMASyX00', SIZE_PIZZA, mid(1)],
      ['Smoky Pepperoni Neapolitan', 'Wood-fired crust topped with pepperoni slices and aged provolone.', 'Pizza', 44900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-002?_a=BAMASyX00', SIZE_PIZZA, mid(2)],
      ['Truffle Wild Mushroom Pizza', 'Roasted cremini, fontina cream, and thyme oil on charred crust.', 'Pizza', 43900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-003?_a=BAMASyX00', SIZE_PIZZA],
      ['Penne Arrabbiata al Forno', 'Slow-simmered spicy tomato sauce with roasted garlic and herbs.', 'Pasta', 32900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-004?_a=BAMASyX00'],
      ['Basil Pesto Spaghetti Bowl', 'Ligurian basil pesto with toasted pine nuts and parmesan.', 'Pasta', 34900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-005?_a=BAMASyX00'],
      ['Herb Garlic Breadsticks', 'Oven-baked sourdough strips brushed with rosemary butter.', 'Sides', 17900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-006?_a=BAMASyX00'],
      ['Napoli Classic Tiramisu', 'Espresso-soaked savoiardi layered with whipped mascarpone.', 'Desserts', 22900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-007?_a=BAMASyX00']
    ])
  },
  {
    id: rid(2),
    ownerUserId: OWNER_2,
    name: 'Craft Smash Burger Co.',
    city: 'Hyderabad',
    description: 'Crispy lacy-edge smash burgers, brioche sandwiches, and seasoned loaded fries.',
    cuisine: 'Burgers • Sandwiches',
    address: 'Road No. 45, Jubilee Hills, Hyderabad',
    lat: 17.4285,
    lng: 78.4145,
    avgPrepMinutes: 12,
    rating: 4.5,
    reviewCount: 318,
    operatingHours: '11:30 AM - 01:00 AM',
    minOrderCents: 14900,
    deliveryFeeCents: 3000,
    promoBadge: '15% OFF',
    deliveryTimeLabel: '22-30 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-02?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-02?_a=BAMASyX00',
    items: buildItems(110, [
      ['Double Smash Cheddar Burger', 'Double seared patty, aged cheddar, house relish on toasted brioche.', 'Burgers', 28900, 11, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-008?_a=BAMASyX00', BURGER_STACK, mid(4)],
      ['Nashville Hot Crispy Chicken Burger', 'Buttermilk fried chicken glazed with cayenne butter.', 'Burgers', 29900, 12, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-009?_a=BAMASyX00', BURGER_STACK],
      ['Crispy Herb Paneer Burger', 'Crunchy paneer fillet with mint aioli and pickled onions.', 'Burgers', 24900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-010?_a=BAMASyX00', BURGER_STACK, mid(5)],
      ['Truffle Mushroom Swiss Burger', 'Caramelized onions, roasted mushrooms, and melted Emmental.', 'Burgers', 27900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-011?_a=BAMASyX00', BURGER_STACK],
      ['Smoked Chicken Club Sandwich', 'Triple-decker toasted sourdough with herb aioli and crisp greens.', 'Sandwiches', 26900, 10, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-012?_a=BAMASyX00'],
      ['Peri-Peri Crisp Fries', 'Crisp skin-on fries dusted with tangy peri-peri spice.', 'Sides', 15900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-013?_a=BAMASyX00'],
      ['Dark Fudge Walnut Brownie', 'Warm cocoa brownie with roasted walnuts.', 'Desserts', 16900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-014?_a=BAMASyX00']
    ])
  },
  {
    id: rid(3),
    ownerUserId: OWNER_1,
    name: 'Deccan Royal Biryani House',
    city: 'Hyderabad',
    description: 'Slow-cooked kacchi dum biryani sealed in clay handis with aged basmati and saffron.',
    cuisine: 'Biryani • Hyderabadi',
    address: 'Madhapur Main Rd, Hyderabad',
    lat: 17.4412,
    lng: 78.3911,
    avgPrepMinutes: 16,
    rating: 4.8,
    reviewCount: 980,
    operatingHours: '11:00 AM - 11:55 PM',
    minOrderCents: 24900,
    deliveryFeeCents: 0,
    promoBadge: 'FREE DELIVERY',
    deliveryTimeLabel: '28-36 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03?_a=BAMASyX00',
    items: buildItems(120, [
      ['Hyderabadi Chicken Dum Biryani', 'Aged saffron basmati layered with spiced chicken and burani raita.', 'Biryani', 38900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-015?_a=BAMASyX00', PORTION_BIRYANI, mid(6)],
      ['Nizami Mutton Dum Biryani', 'Tender goat cuts slow-steamed with caramelized onions and mint.', 'Biryani', 46900, 18, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-016?_a=BAMASyX00', PORTION_BIRYANI, mid(7)],
      ['Subz Zafrani Veg Biryani', 'Charred paneer, crisp beans, and aromatic saffron rice.', 'Biryani', 31900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-017?_a=BAMASyX00', PORTION_BIRYANI],
      ['Chicken 65 Roast Bowl', 'Curry leaf and red-chili tossed crisp Andhra fried chicken.', 'Starters', 29900, 12, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-018?_a=BAMASyX00'],
      ['Hyderabadi Chicken Seekh Kebab', 'Charcoal-grilled minced chicken skewers with mint chutney.', 'Starters', 33900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-019?_a=BAMASyX00'],
      ['Saffron Double Ka Meetha', 'Saffron milk-soaked brioche topped with pistachios.', 'Desserts', 16900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-020?_a=BAMASyX00'],
      ['Irani Karak Zafrani Chai', 'Cardamom-infused rich dum tea.', 'Beverages', 9900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-021?_a=BAMASyX00']
    ])
  },

  {
    id: rid(4),
    ownerUserId: OWNER_1,
    name: 'Vidyarthi Heritage Bhavan',
    city: 'Bengaluru',
    description: 'Crispy golden benne masala dosas, fluffy mallige idlis, and brass-tumbler filter coffee.',
    cuisine: 'South Indian • Tiffins',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    lat: 12.9784,
    lng: 77.6408,
    avgPrepMinutes: 10,
    rating: 4.8,
    reviewCount: 1120,
    operatingHours: '06:30 AM - 10:30 PM',
    minOrderCents: 9900,
    deliveryFeeCents: 2000,
    promoBadge: '25% OFF',
    deliveryTimeLabel: '18-26 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-04?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-04?_a=BAMASyX00',
    items: buildItems(130, [
      ['Bengaluru Benne Masala Dosa', 'Thick butter-roasted crepe stuffed with turmeric potato palya.', 'Dosa', 17900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-022?_a=BAMASyX00', DOSA_BUTTER],
      ['Ghee Podi Roast Dosa', 'Paper-thin crisp roast generously brushed with pure ghee and podi.', 'Dosa', 19900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-023?_a=BAMASyX00', DOSA_BUTTER],
      ['Mysore Sponge Set Dosa', 'Three fluffy sponge dosas served with spiced coconut sagu.', 'Dosa', 15900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-024?_a=BAMASyX00'],
      ['Thatte Idli & Uddina Vada', 'Steamed plate idli paired with crispy black-lentil vada and sambar.', 'Idli & Vada', 13900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-025?_a=BAMASyX00'],
      ['Karnataka Bisi Bele Bath', 'Traditional spiced lentil rice with ghee and crisp boondi.', 'Meals', 18900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-026?_a=BAMASyX00'],
      ['Temple Tempered Curd Rice', 'Creamy tempered yogurt rice with pomegranate and mustard.', 'Meals', 14900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-027?_a=BAMASyX00'],
      ['Chikmagalur Filter Kaapi', '80-20 estate coffee decoction whisked with frothy milk.', 'Beverages', 9900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-028?_a=BAMASyX00']
    ])
  },
  {
    id: rid(5),
    ownerUserId: OWNER_2,
    name: 'Kuro Sushi & Ramen Bar',
    city: 'Bengaluru',
    description: 'Hand-rolled uramaki platters, 12-hour simmered miso ramen, and crisp gyoza.',
    cuisine: 'Japanese • Sushi & Ramen',
    address: 'Lavelle Road, Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    avgPrepMinutes: 16,
    rating: 4.7,
    reviewCount: 410,
    operatingHours: '12:00 PM - 11:30 PM',
    minOrderCents: 29900,
    deliveryFeeCents: 4000,
    promoBadge: 'CHEF PICK',
    deliveryTimeLabel: '28-36 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-05?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-05?_a=BAMASyX00',
    items: buildItems(140, [
      ['Salmon & Avocado Uramaki Platter', 'Chef-curated 12-piece uramaki and maki assortment with wasabi.', 'Sushi', 62900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-029?_a=BAMASyX00'],
      ['Fresh Salmon Nigiri (6 pcs)', 'Pressed sushi rice topped with fresh Atlantic salmon slices.', 'Sushi', 52900, 13, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-030?_a=BAMASyX00'],
      ['California Avocado Roll', 'Inside-out sushi roll with crisp cucumber, avocado, and sesame.', 'Sushi', 44900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-031?_a=BAMASyX00'],
      ['Tonkotsu Miso Ramen', 'Slow-simmered broth, ramen noodles, chashu, and soft-boiled egg.', 'Ramen', 48900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-032?_a=BAMASyX00', RAMEN_SPICE],
      ['Spicy Shoyu Veg Ramen', 'Soy-tare fragrant broth with roasted mushrooms, scallions, and nori.', 'Ramen', 43900, 15, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-033?_a=BAMASyX00', RAMEN_SPICE],
      ['Pan-Seared Pork & Veg Gyoza', 'Crispy bottom Japanese dumplings with soy-vinegar dip.', 'Sides', 29900, 10, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-034?_a=BAMASyX00'],
      ['Uji Matcha Cheesecake', 'Velvety Japanese green-tea baked cheesecake slice.', 'Desserts', 29900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-035?_a=BAMASyX00']
    ])
  },
  {
    id: rid(6),
    ownerUserId: OWNER_2,
    name: 'Koramangala Grill & Burgers',
    city: 'Bengaluru',
    description: 'Flame-grilled gourmet burgers, loaded fries, and warm chocolate brownies.',
    cuisine: 'Burgers • American',
    address: '80 Feet Road, Koramangala 4th Block, Bengaluru',
    lat: 12.9352,
    lng: 77.6245,
    avgPrepMinutes: 13,
    rating: 4.5,
    reviewCount: 289,
    operatingHours: '11:30 AM - 01:30 AM',
    minOrderCents: 17900,
    deliveryFeeCents: 3000,
    promoBadge: '15% OFF',
    deliveryTimeLabel: '22-30 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-06?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-06?_a=BAMASyX00',
    items: buildItems(150, [
      ['Smoky BBQ Bacon Smash', 'Double smashed patty, smoked streaky bacon, and cheddar glaze.', 'Burgers', 32900, 12, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-036?_a=BAMASyX00', BURGER_STACK],
      ['Cali Double Cheese Burger', 'Double seared patty, crisp iceberg, tomato, and special sauce.', 'Burgers', 29900, 11, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-037?_a=BAMASyX00', BURGER_STACK],
      ['Achari Paneer Tikka Burger', 'Charred spiced paneer slab with pickled onion mayo.', 'Burgers', 25900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-038?_a=BAMASyX00', BURGER_STACK],
      ['Grilled Mushroom Onion Roll Burger', 'Toasted onion bun stacked with swiss cheese and cremini.', 'Burgers', 28900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-039?_a=BAMASyX00', BURGER_STACK],
      ['Truffle Loaded Fries', 'Hand-cut crispy fries drenched in melted cheese & herb aioli.', 'Sides', 18900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-040?_a=BAMASyX00'],
      ['Cheddar Jalapeno Tater Fries', 'Spiced golden fries topped with spicy queso and scallions.', 'Sides', 17900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-041?_a=BAMASyX00'],
      ['Caramel Chocolate Brownie Square', 'Fudgy dark cocoa square baked fresh.', 'Desserts', 17900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-042?_a=BAMASyX00']
    ])
  },

  {
    id: rid(7),
    ownerUserId: OWNER_1,
    name: 'Chettinad Pepper Courtyard',
    city: 'Chennai',
    description: 'Black-pepper Chettinad curries, Dindigul biryani, and Madurai kothu parotta.',
    cuisine: 'Chettinad • South Indian Meals',
    address: '2nd Main Rd, Adyar, Chennai',
    lat: 13.0012,
    lng: 80.2565,
    avgPrepMinutes: 15,
    rating: 4.7,
    reviewCount: 530,
    operatingHours: '11:00 AM - 11:00 PM',
    minOrderCents: 17900,
    deliveryFeeCents: 3000,
    promoBadge: 'POPULAR',
    deliveryTimeLabel: '25-33 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-07?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-07?_a=BAMASyX00',
    items: buildItems(160, [
      ['Chettinad Pepper Chicken Curry', 'Freshly stone-ground black peppercorn and star anise masala.', 'Curries', 34900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-043?_a=BAMASyX00'],
      ['Madurai Chicken Kothu Parotta', 'Shredded flaky parotta seared on iron tawa with spicy salna.', 'Mains', 26900, 12, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-044?_a=BAMASyX00'],
      ['Dindigul Mutton Biryani', 'Short-grain seeraga samba aromatic mutton biryani.', 'Biryani', 38900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-045?_a=BAMASyX00', PORTION_BIRYANI],
      ['Crispy Onion Rava Dosa', 'Lacy semolina crepe studded with cumin and green chilies.', 'Dosa', 17900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-046?_a=BAMASyX00'],
      ['Kuzhi Paniyaram Trio', 'Crisp fermented dumplings served with three chutneys.', 'Idli & Vada', 14900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-047?_a=BAMASyX00'],
      ['Vermicelli Cashew Payasam', 'Warm saffron milk kheer studded with ghee-roasted cashews.', 'Desserts', 15900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-048?_a=BAMASyX00'],
      ['Kumbakonam Brass Filter Coffee', 'Strong chicory-blend filter coffee in traditional davara tumbler.', 'Beverages', 9900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-049?_a=BAMASyX00']
    ])
  },
  {
    id: rid(8),
    ownerUserId: OWNER_1,
    name: 'Marina Coastal Kitchen',
    city: 'Chennai',
    description: 'Malabar appam, coconut-simmered fish curry, parotta, and rose milk.',
    cuisine: 'Coastal • Seafood',
    address: 'Luz Church Rd, Mylapore, Chennai',
    lat: 13.0338,
    lng: 80.2687,
    avgPrepMinutes: 16,
    rating: 4.6,
    reviewCount: 294,
    operatingHours: '11:30 AM - 11:00 PM',
    minOrderCents: 24900,
    deliveryFeeCents: 3500,
    promoBadge: 'FRESH CATCH',
    deliveryTimeLabel: '28-38 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-08?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-08?_a=BAMASyX00',
    items: buildItems(170, [
      ['Malabar Fish Curry & Red Rice', 'Kudampuli tamarind and coconut milk curry over matta rice.', 'Coastal', 43900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-050?_a=BAMASyX00'],
      ['Traditional Malabar Dum Biryani', 'Ghee-fragrant kaima rice slow-cooked with coastal spices.', 'Biryani', 38900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-051?_a=BAMASyX00', PORTION_BIRYANI],
      ['Laced Rice Appam Trio', 'Crispy-edged fermented rice hoppers with soft fluffy centers.', 'Coastal', 15900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-052?_a=BAMASyX00'],
      ['Mix Dal Appam & Sambar', 'Hearty lentil-rice paniyaram bites served with drumstick sambar.', 'Tiffins', 16900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-053?_a=BAMASyX00'],
      ['Malabar Flaky Parotta & Curry', 'Layered hand-spun parottas paired with spiced egg masala.', 'Mains', 23900, 12, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-054?_a=BAMASyX00'],
      ['Ginger Chutney Rava Dosa', 'Golden lacy rava roast with fiery Madras ginger chutney.', 'Dosa', 17900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-055?_a=BAMASyX00'],
      ['Madras Chilled Rose Milk', 'Chilled sweetened milk infused with fragrant rose essence.', 'Beverages', 11900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-056?_a=BAMASyX00']
    ])
  },
  {
    id: rid(9),
    ownerUserId: OWNER_2,
    name: 'Filter Kaapi & Crunch Cafe',
    city: 'Chennai',
    description: 'All-day South Indian tiffins, grilled panini sandwiches, and Madras degree coffee.',
    cuisine: 'Tiffins • Beverages & Snacks',
    address: 'Usman Rd, T. Nagar, Chennai',
    lat: 13.0418,
    lng: 80.2341,
    avgPrepMinutes: 9,
    rating: 4.5,
    reviewCount: 410,
    operatingHours: '07:00 AM - 11:00 PM',
    minOrderCents: 9900,
    deliveryFeeCents: 2000,
    promoBadge: '20% OFF',
    deliveryTimeLabel: '18-25 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-09?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-09?_a=BAMASyX00',
    items: buildItems(180, [
      ['Ghee Pongal & Medu Vada', 'Silky moong-dal rice tempered with whole pepper and cashews.', 'Idli & Vada', 15900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-057?_a=BAMASyX00'],
      ['Karaikudi Podi Plain Dosa', 'Paper-thin crisp ghee dosa served with three chutneys.', 'Dosa', 16900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-058?_a=BAMASyX00', DOSA_BUTTER],
      ['Tomato Onion Masala Uttapam', 'Thick savory pancake topped with charred onions and cilantro.', 'Dosa', 15900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-059?_a=BAMASyX00'],
      ['Pressed Roasted Panini', 'Warm grilled sourdough panini with cheddar and roasted peppers.', 'Sandwiches', 21900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-060?_a=BAMASyX00'],
      ['Madras Sambar Idli Vada Bowl', 'Steamed idli and crisp vada drenched in aromatic sambar.', 'Idli & Vada', 13900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-061?_a=BAMASyX00'],
      ['Crisp Medu Vada Pair', 'Golden spiced urad dal fritters with coconut chutney.', 'Idli & Vada', 11900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-062?_a=BAMASyX00'],
      ['South Indian Degree Filter Kaapi', 'Steaming classic Madras filter coffee with rich crema.', 'Beverages', 8900, 3, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-063?_a=BAMASyX00']
    ])
  },

  {
    id: rid(10),
    ownerUserId: OWNER_2,
    name: 'Bombay Pav & Tawa Co.',
    city: 'Mumbai',
    description: 'Buttery tawa pav bhaji, fiery lasooni vada pav, Bombay chaat, and rose falooda.',
    cuisine: 'Mumbai Street • Fast Food',
    address: 'Hill Road, Bandra West, Mumbai',
    lat: 19.0596,
    lng: 72.8295,
    avgPrepMinutes: 10,
    rating: 4.7,
    reviewCount: 840,
    operatingHours: '10:00 AM - 01:00 AM',
    minOrderCents: 12900,
    deliveryFeeCents: 2500,
    promoBadge: 'BOMBAY FAV',
    deliveryTimeLabel: '20-28 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-10?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-10?_a=BAMASyX00',
    items: buildItems(190, [
      ['Bombay Amul Butter Pav Bhaji', 'Mashed vegetable bhaji cooked on hot tawa with two buttered ladi pavs.', 'Street', 21900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-064?_a=BAMASyX00'],
      ['Thecha Cheese Vada Pav (2 pcs)', 'Crisp batata vada with dry garlic chutney and fiery green chili.', 'Street', 12900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-065?_a=BAMASyX00'],
      ['Bhel Puri Coastal Mix', 'Puffed rice tossed with tangy tamarind, mango, and crisp sev.', 'Chaat', 12900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-066?_a=BAMASyX00'],
      ['Bombay Crisp Sev Puri Plate', 'Crunchy papdi topped with spiced potatoes, chutneys, and sev.', 'Chaat', 14900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-067?_a=BAMASyX00'],
      ['Hot Ragda Pattice Bowl', 'Crisp potato tikkis smothered in spiced white-pea gravy.', 'Chaat', 15900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-068?_a=BAMASyX00'],
      ['Pani Puri Ragda Shots', 'Crisp hollow puris stuffed with warm ragda and chilled teekha pani.', 'Chaat', 13900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-069?_a=BAMASyX00'],
      ['Royal Rose Kulfi Falooda', 'Chilled vermicelli, sabja seeds, rose milk, and malai kulfi.', 'Desserts', 18900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-070?_a=BAMASyX00']
    ])
  },
  {
    id: rid(11),
    ownerUserId: OWNER_1,
    name: 'Malabar Bay Kitchen',
    city: 'Mumbai',
    description: 'Malvani coastal prawns, feathery neer dosa, Mangalore uttapam, and chilled solkadhi.',
    cuisine: 'Coastal • Konkan',
    address: 'Kamala Mills Compound, Lower Parel, Mumbai',
    lat: 19.0048,
    lng: 72.8256,
    avgPrepMinutes: 16,
    rating: 4.8,
    reviewCount: 462,
    operatingHours: '12:00 PM - 11:30 PM',
    minOrderCents: 29900,
    deliveryFeeCents: 3500,
    promoBadge: 'CHEF PICK',
    deliveryTimeLabel: '28-38 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-11?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-11?_a=BAMASyX00',
    items: buildItems(200, [
      ['Konkan Prawn Bharta & Rice', 'Roasted spiced coastal prawns folded with coconut and green chili.', 'Coastal', 47900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-071?_a=BAMASyX00'],
      ['Neer Dosa Stack with Chutney', 'Feathery watery-rice crepes served with roasted red coconut chutney.', 'Dosa', 15900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-072?_a=BAMASyX00'],
      ['Crisp Neer Dosa Coastal Plate', 'Delicate laced rice crepes paired with coastal curry.', 'Dosa', 18900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-073?_a=BAMASyX00'],
      ['Lacy Dosa Chutney Sambar', 'Golden crisp South coastal dosa with twin chutneys and sambar.', 'Dosa', 16900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-074?_a=BAMASyX00'],
      ['Kundapur Onion Uttapam', 'Soft fermented uttapam garnished with fresh herbs.', 'Tiffins', 16900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-075?_a=BAMASyX00'],
      ['Chilled Kokum Solkadhi', 'Refreshing pink kokum and coconut milk digestive.', 'Beverages', 12900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-076?_a=BAMASyX00'],
      ['Handi Saffron Double Ka Meetha', 'Warm cardamom bread pudding garnished with dry fruits.', 'Desserts', 17900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-077?_a=BAMASyX00']
    ])
  },
  {
    id: rid(12),
    ownerUserId: OWNER_2,
    name: 'Velvet Oven & Brew Cafe',
    city: 'Mumbai',
    description: 'Belgian molten lava cakes, fudge brownies, artisanal gelatos, and craft coffees.',
    cuisine: 'Desserts • Bakery & Coffee',
    address: 'Arthur Bunder Rd, Colaba, Mumbai',
    lat: 18.9154,
    lng: 72.8286,
    avgPrepMinutes: 8,
    rating: 4.9,
    reviewCount: 730,
    operatingHours: '09:00 AM - 01:00 AM',
    minOrderCents: 14900,
    deliveryFeeCents: 2000,
    promoBadge: '4.9 RATED',
    deliveryTimeLabel: '18-24 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-12?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-12?_a=BAMASyX00',
    items: buildItems(210, [
      ['Belgian Molten Choco Lava Cake', 'Warm dark couverture ganache center inside moist sponge.', 'Desserts', 19900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-078?_a=BAMASyX00'],
      ['Death by Chocolate Brownie Sundae', 'Double fudge brownie smothered in warm chocolate sauce.', 'Desserts', 23900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-079?_a=BAMASyX00'],
      ['Raspberry Baked Cheesecake', 'Creamy New York cheesecake crowned with tangy berry compote.', 'Desserts', 25900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-080?_a=BAMASyX00'],
      ['Classic Artisanal Gelato Cup', 'Slow-churned creamy Italian gelato scoops.', 'Ice Cream', 18900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-081?_a=BAMASyX00'],
      ['Dark Chocolate Truffle Tart', 'Crisp cocoa pastry shell filled with silky dark ganache.', 'Desserts', 21900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-082?_a=BAMASyX00'],
      ['Salted Caramel Cold Coffee', 'Double espresso spun with Madagascar vanilla gelato over ice.', 'Beverages', 18900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-083?_a=BAMASyX00'],
      ['Velvety Hot Cappuccino', 'Freshly pulled double espresso with micro-foamed milk.', 'Beverages', 15900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-084?_a=BAMASyX00']
    ])
  },

  {
    id: rid(13),
    ownerUserId: OWNER_1,
    name: 'Deccan Wada & Misal House',
    city: 'Pune',
    description: 'Spicy Puneri kat misal pav, crispy sabudana vada, puran poli, and mango shrikhand.',
    cuisine: 'Maharashtrian • Street Food',
    address: 'Karve Road, Kothrud, Pune',
    lat: 18.5074,
    lng: 73.8077,
    avgPrepMinutes: 10,
    rating: 4.7,
    reviewCount: 640,
    operatingHours: '08:00 AM - 10:30 PM',
    minOrderCents: 9900,
    deliveryFeeCents: 2000,
    promoBadge: 'PUNE ICONIC',
    deliveryTimeLabel: '19-26 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-13?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-13?_a=BAMASyX00',
    items: buildItems(220, [
      ['Puneri Special Misal Pav', 'Sprouted matki curry topped with farsan, tari kat, onion, and soft pav.', 'Street', 15900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-085?_a=BAMASyX00'],
      ['Kolhapuri Jhanzhanit Misal', 'Extra fiery red-chili tari misal served with dahi and lemon.', 'Street', 16900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-086?_a=BAMASyX00'],
      ['Crispy Sabudana Vada & Chutney', 'Golden sago-peanut fritters paired with sweet curd chutney.', 'Street', 12900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-087?_a=BAMASyX00'],
      ['Kothimbir Vadi Platter', 'Steamed & pan-crisped coriander gram-flour squares.', 'Starters', 13900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-088?_a=BAMASyX00'],
      ['Warm Ghee Puran Poli', 'Sweet chana-jaggery stuffed flatbread brushed with pure ghee.', 'Desserts', 14900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-089?_a=BAMASyX00'],
      ['Pune Mango Shrikhand Bowl', 'Silky hung-curd dessert blended with ripe Alphonso mango.', 'Desserts', 16900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-090?_a=BAMASyX00'],
      ['Cardamom Saffron Shrikhand', 'Classic chilled Maharashtrian saffron pistachio shrikhand.', 'Desserts', 14900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-091?_a=BAMASyX00']
    ])
  },
  {
    id: rid(14),
    ownerUserId: OWNER_2,
    name: 'Koregaon Pizzeria & Pasta',
    city: 'Pune',
    description: 'Hand-stretched Roman flatbread pizzas, baked mac & cheese, and cheesy garlic bread.',
    cuisine: 'Pizza • Italian',
    address: 'Lane 7, Koregaon Park, Pune',
    lat: 18.5362,
    lng: 73.894,
    avgPrepMinutes: 14,
    rating: 4.6,
    reviewCount: 350,
    operatingHours: '11:30 AM - 11:45 PM',
    minOrderCents: 19900,
    deliveryFeeCents: 3000,
    promoBadge: '20% OFF',
    deliveryTimeLabel: '24-32 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-14?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-14?_a=BAMASyX00',
    items: buildItems(230, [
      ['Four Cheese Formaggi Pizza', 'Mozzarella, gorgonzola, smoked scamorza, and parmesan.', 'Pizza', 41900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-092?_a=BAMASyX00', SIZE_PIZZA],
      ['Quattro Fromaggi Wood-Fired', 'Bubble-charred crust blanketed with four artisanal cheeses.', 'Pizza', 43900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-093?_a=BAMASyX00', SIZE_PIZZA],
      ['Roasted Mushroom Pizza Slice', 'Stone-baked pizza crowned with sliced wild mushrooms and oregano.', 'Pizza', 37900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-094?_a=BAMASyX00', SIZE_PIZZA],
      ['Baked Truffle Mac & Cheese', 'Rigatoni baked under crisp golden cheese crust.', 'Pasta', 34900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-095?_a=BAMASyX00'],
      ['Alfredo Fettuccine Pasta', 'Velvety parmesan cream sauce with cracked black pepper.', 'Pasta', 35900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-096?_a=BAMASyX00'],
      ['Roasted Vegetable Lasagna', 'Layered pasta sheets with tomato ragu and creamy ricotta.', 'Pasta', 36900, 16, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-097?_a=BAMASyX00'],
      ['Rosemary Cheesy Garlic Bread', 'Pull-apart oven-baked loaf topped with melted mozzarella.', 'Sides', 19900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-098?_a=BAMASyX00']
    ])
  },
  {
    id: rid(15),
    ownerUserId: OWNER_1,
    name: 'Irani Chai & Bun Maska Bakery',
    city: 'Pune',
    description: 'Pillow-soft maska buns, club sandwiches, Belgian waffles, and steaming Irani chai.',
    cuisine: 'Cafe • Bakery & Beverages',
    address: 'MG Road, Camp, Pune',
    lat: 18.5167,
    lng: 73.8794,
    avgPrepMinutes: 8,
    rating: 4.8,
    reviewCount: 520,
    operatingHours: '07:00 AM - 11:00 PM',
    minOrderCents: 9900,
    deliveryFeeCents: 2000,
    promoBadge: 'HERITAGE',
    deliveryTimeLabel: '16-22 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-15?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-15?_a=BAMASyX00',
    items: buildItems(240, [
      ['Warm Bakery Bun Maska', 'Soft Irani bakery bun slathered with whipped butter.', 'Bakery', 8900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-099?_a=BAMASyX00'],
      ['Irani Toasted Club Sandwich', 'Crisp triple-layer toasted bread with cheddar and spiced mayo.', 'Sandwiches', 21900, 9, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-100?_a=BAMASyX00'],
      ['Gooey Fudge Brownie Square', 'Served warm with rich cocoa glaze.', 'Desserts', 15900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-101?_a=BAMASyX00'],
      ['Classic Berry Panna Cotta', 'Silky vanilla cream custard chilled to perfection.', 'Desserts', 19900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-102?_a=BAMASyX00'],
      ['Belgian Crisp Waffles Pair', 'Warm golden caramelized waffles dusted with sugar.', 'Desserts', 21900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-103?_a=BAMASyX00'],
      ['Authentic Irani Masala Chai', 'Simmered whole-milk cardamom ginger tea.', 'Beverages', 11900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-104?_a=BAMASyX00'],
      ['Double Shot Cold Brew Coffee', '16-hour steeped cold-brew black coffee over ice.', 'Beverages', 16900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-105?_a=BAMASyX00']
    ])
  },

  {
    id: rid(16),
    ownerUserId: OWNER_1,
    name: 'Tandoor & Copper',
    city: 'Delhi NCR',
    description: 'Charcoal-pit Old Delhi butter chicken, smoky paneer tikka, dal makhani, and garlic naan.',
    cuisine: 'North Indian • Mughlai',
    address: 'Outer Circle, Connaught Place, New Delhi',
    lat: 28.6315,
    lng: 77.2167,
    avgPrepMinutes: 15,
    rating: 4.8,
    reviewCount: 1050,
    operatingHours: '11:30 AM - 12:30 AM',
    minOrderCents: 24900,
    deliveryFeeCents: 3500,
    promoBadge: 'CHEF PICK',
    deliveryTimeLabel: '26-34 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-16?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-16?_a=BAMASyX00',
    items: buildItems(250, [
      ['Old Delhi Butter Chicken', 'Charcoal-roasted chicken tikka simmered in velvety tomato-fenugreek makhani.', 'Curries', 41900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-106?_a=BAMASyX00', undefined, mid(8)],
      ['Smoky Paneer Tikka Platter', 'Marinated malai & tandoori paneer char-grilled over live embers.', 'Starters', 32900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-107?_a=BAMASyX00', undefined, mid(9)],
      ['24-Hour Copper Dal Makhani', 'Slow-simmered black lentils finished with cultured butter and cream.', 'Curries', 29900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-108?_a=BAMASyX00', undefined, mid(10)],
      ['Charcoal Mutton Seekh Kebab', 'Minced spiced lamb skewered and char-grilled over coal.', 'Starters', 42900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-109?_a=BAMASyX00'],
      ['Roasted Garlic Butter Naan', 'Tandoor-blistered naan brushed with roasted garlic butter.', 'Breads', 12900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-110?_a=BAMASyX00'],
      ['Punjabi Butter Chicken & Naan Meal', 'Signature butter chicken paired with fresh tandoori butter naan.', 'Meals', 45900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-111?_a=BAMASyX00'],
      ['Pistachio Malai Handi Kulfi', 'Slow-reduced clay-pot kulfi dusted with roasted pistachio.', 'Desserts', 16900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-112?_a=BAMASyX00']
    ])
  },
  {
    id: rid(17),
    ownerUserId: OWNER_2,
    name: 'Old Delhi Chole & Kulcha Co.',
    city: 'Delhi NCR',
    description: 'Amritsari chole bhature, rajma chawal, tangy chaat, hot jalebi, and mango lassi.',
    cuisine: 'North Indian Street • Chaat',
    address: 'Ajmal Khan Rd, Karol Bagh, New Delhi',
    lat: 28.6517,
    lng: 77.1909,
    avgPrepMinutes: 11,
    rating: 4.7,
    reviewCount: 790,
    operatingHours: '08:30 AM - 11:00 PM',
    minOrderCents: 12900,
    deliveryFeeCents: 2000,
    promoBadge: 'FREE LASSI ON ₹399',
    deliveryTimeLabel: '20-28 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-17?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-17?_a=BAMASyX00',
    items: buildItems(260, [
      ['Pindi Chole & Fluffy Bhature', 'Dark tea-spiced chickpeas with pickled onions, chili & hot bhature.', 'Street', 18900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-113?_a=BAMASyX00'],
      ['Amritsari Dal Makhani Bowl', 'Punjabi slow-cooked urad dal topped with melting butter.', 'Mains', 23900, 12, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-114?_a=BAMASyX00'],
      ['Chandni Chowk Dahi Bhalla', 'Melt-in-mouth lentil dumplings topped with yogurt & ginger juliennes.', 'Chaat', 14900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-115?_a=BAMASyX00'],
      ['Crisp Aloo Tikki Chaat', 'Ghee-griddled potato patties with chickpeas and papdi.', 'Chaat', 15900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-116?_a=BAMASyX00'],
      ['Jammu Rajma Chawal Bowl', 'Slow-simmered red kidney beans over fragrant basmati rice.', 'Meals', 21900, 10, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-117?_a=BAMASyX00'],
      ['Garma Garam Kesar Jalebi', 'Crisp golden spirals soaked in saffron cardamom syrup.', 'Desserts', 14900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-118?_a=BAMASyX00'],
      ['Mango Thick Lassi', 'Chilled Alphonso mango blended with fresh hand-churned dahi.', 'Beverages', 13900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-119?_a=BAMASyX00']
    ])
  },
  {
    id: rid(18),
    ownerUserId: OWNER_2,
    name: 'Wok & Flame Express',
    city: 'Delhi NCR',
    description: 'High-flame street wok Hakka noodles, burnt-garlic fried rice, kung pao, and momos.',
    cuisine: 'Chinese • Wok & Momos',
    address: 'DLF CyberHub, Gurugram, Delhi NCR',
    lat: 28.495,
    lng: 77.0895,
    avgPrepMinutes: 12,
    rating: 4.5,
    reviewCount: 470,
    operatingHours: '11:30 AM - 01:00 AM',
    minOrderCents: 16900,
    deliveryFeeCents: 2500,
    promoBadge: '15% OFF',
    deliveryTimeLabel: '22-30 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-18?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-18?_a=BAMASyX00',
    items: buildItems(270, [
      ['Veg Hakka Street Wok Noodles', 'High-flame tossed noodles with charred scallions, pak choi, and soy.', 'Noodles', 24900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-120?_a=BAMASyX00'],
      ['Wok Hakka & Veg Manchurian Combo', 'Smoky Indo-Chinese noodles served alongside tangy manchurian.', 'Noodles', 28900, 12, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-121?_a=BAMASyX00'],
      ['Burnt Garlic Triple Fried Rice', 'Fragrant wok-tossed rice with crisp garlic and seasonal veggies.', 'Rice', 25900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-122?_a=BAMASyX00'],
      ['Golden Wok Fried Rice Bowl', 'Tossed long-grain rice with spring onion, carrots, and soy.', 'Rice', 23900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-123?_a=BAMASyX00'],
      ['Crispy Veg Manchurian Gravy', 'Hand-rolled vegetable dumplings in tangy soy-ginger glaze.', 'Mains', 23900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-124?_a=BAMASyX00'],
      ['Kung Pao Chicken With Rice', 'Roasted peanuts, dried red chilies, and glossy glaze over rice.', 'Mains', 32900, 13, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-125?_a=BAMASyX00'],
      ['Steamed Darjeeling Chicken Momos (8 pcs)', 'Juicy minced dumplings with fiery red tomato chutney.', 'Starters', 21900, 10, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-126?_a=BAMASyX00']
    ])
  },

  {
    id: rid(19),
    ownerUserId: OWNER_1,
    name: 'Park Street Heritage Kitchen',
    city: 'Kolkata',
    description: 'Slow-braised Bengali Kosha Mangsho, Bhetki fish fry, Chingri malai curry, and mishti doi.',
    cuisine: 'Bengali • Heritage Dining',
    address: 'Park Street, Mullick Bazar, Kolkata',
    lat: 22.5513,
    lng: 88.3526,
    avgPrepMinutes: 16,
    rating: 4.8,
    reviewCount: 590,
    operatingHours: '11:30 AM - 11:00 PM',
    minOrderCents: 24900,
    deliveryFeeCents: 3000,
    promoBadge: 'KOLKATA CLASSIC',
    deliveryTimeLabel: '26-35 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-19?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-19?_a=BAMASyX00',
    items: buildItems(280, [
      ['Diamond Bhetki Fish Fry', 'Crumb-fried fresh Bhetki fillet served with pungent kasundi mustard.', 'Starters', 36900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-127?_a=BAMASyX00'],
      ['Bengali Crisp Fish Cutlet', 'Golden pan-fried mustard spiced coastal fillet cutlet.', 'Starters', 34900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-128?_a=BAMASyX00'],
      ['Chingri Malai Coconut Curry', 'Tiger prawns simmered in rich coconut cream and whole spices.', 'Coastal', 47900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-129?_a=BAMASyX00'],
      ['Daab Chingri Tender Coconut Prawns', 'Mustard-spiced prawns slow-baked inside tender green coconut.', 'Coastal', 49900, 16, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-130?_a=BAMASyX00'],
      ['Indian Vegetable Cashew Pulao', 'Fragrant spiced basmati pulao studded with peas and roasted cashews.', 'Meals', 26900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-131?_a=BAMASyX00'],
      ['Earthen-Pot Mishti Doi', 'Caramelized sweet curd set traditionally in terracotta.', 'Desserts', 12900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-132?_a=BAMASyX00'],
      ['Hot Crispy Punjabi Samosa Pair', 'Flaky spiced potato & green-pea stuffed pastries with chutney.', 'Starters', 11900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-133?_a=BAMASyX00']
    ])
  },
  {
    id: rid(20),
    ownerUserId: OWNER_1,
    name: 'Calcutta Royal Dum Biryani',
    city: 'Kolkata',
    description: 'Signature Awadhi-style Kolkata biryani with saffron potato & Nizam kathi rolls.',
    cuisine: 'Biryani • Kathi Rolls',
    address: 'Sector V, Salt Lake, Kolkata',
    lat: 22.5735,
    lng: 88.4331,
    avgPrepMinutes: 14,
    rating: 4.7,
    reviewCount: 720,
    operatingHours: '11:00 AM - 12:00 AM',
    minOrderCents: 19900,
    deliveryFeeCents: 2500,
    promoBadge: 'ALOO SPECIAL',
    deliveryTimeLabel: '24-32 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-20?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-20?_a=BAMASyX00',
    items: buildItems(290, [
      ['Kolkata Chicken Dum Biryani', 'Delicate long-grain basmati with slow-steamed chicken and golden aloo.', 'Biryani', 32900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-134?_a=BAMASyX00', PORTION_BIRYANI],
      ['Awadhi Royal Handi Biryani', 'Slow-sealed saffron basmati layered with roasted whole spices.', 'Biryani', 35900, 15, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-135?_a=BAMASyX00', PORTION_BIRYANI],
      ['Subz Kolkata Biryani', 'Paneer cubes, saffron aloo, and caramelized onion basmati rice.', 'Biryani', 27900, 13, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-136?_a=BAMASyX00', PORTION_BIRYANI],
      ['Double Egg Chicken Kathi Roll', 'Flaky laccha paratha coated with egg & smoky chicken tikka.', 'Rolls', 21900, 10, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-137?_a=BAMASyX00'],
      ['Smoky Chicken Kathi Roll', 'Char-grilled spiced chicken skewers wrapped in paratha with lime.', 'Rolls', 20900, 10, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-138?_a=BAMASyX00'],
      ['Nizam Paneer Kathi Wrap', 'Char-grilled cottage cheese wrapped with pickled onions & mint sauce.', 'Rolls', 19900, 9, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-139?_a=BAMASyX00'],
      ['Kolkata Minced Mughlai Kebab', 'Spiced coal-charred seekh kebabs brushed with ghee.', 'Starters', 34900, 14, false, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-140?_a=BAMASyX00']
    ])
  },
  {
    id: rid(21),
    ownerUserId: OWNER_2,
    name: 'Mishti & Chai Conservatory',
    city: 'Kolkata',
    description: 'Nolen gur sandesh, spongy rasgulla, kesaria rasmalai, and artisanal matcha lattes.',
    cuisine: 'Desserts • Bengali Sweets & Cafe',
    address: 'Gariahat Rd, Ballygunge, Kolkata',
    lat: 22.5204,
    lng: 88.3659,
    avgPrepMinutes: 7,
    rating: 4.9,
    reviewCount: 410,
    operatingHours: '08:00 AM - 10:30 PM',
    minOrderCents: 11900,
    deliveryFeeCents: 2000,
    promoBadge: '4.9 RATED',
    deliveryTimeLabel: '16-22 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-21?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-21?_a=BAMASyX00',
    items: buildItems(300, [
      ['Spongy Bengali Rasgulla (4 pcs)', 'Light warm chhena dumplings simmered in sugar syrup.', 'Desserts', 14900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-141?_a=BAMASyX00'],
      ['Kesar Rabdi Rasgulla Duo', 'Juicy golden rasgullas crowned with thick reduced saffron rabdi.', 'Desserts', 17900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-142?_a=BAMASyX00'],
      ['Kesaria Royal Rasmalai', 'Chilled saffron-cardamom milk discs topped with pistachio slivers.', 'Desserts', 16900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-143?_a=BAMASyX00'],
      ['Soft Chhena Rasmalai Bowl', 'Melt-in-mouth cottage cheese patties steeped in sweetened cream.', 'Desserts', 15900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-144?_a=BAMASyX00'],
      ['Hot Gulab Jamun Cup', 'Caramelized khoya dumplings soaked in warm rose-cardamom syrup.', 'Desserts', 12900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-145?_a=BAMASyX00'],
      ['Iced Ceremonial Matcha Latte', 'Chilled matcha whisked over oat milk and ice cubes.', 'Beverages', 18900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-146?_a=BAMASyX00'],
      ['Fresh Whipped Matcha Latte', 'Hot stone-ground Japanese green tea whisked with steamed milk.', 'Beverages', 17900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-147?_a=BAMASyX00']
    ])
  },

  {
    id: rid(22),
    ownerUserId: OWNER_1,
    name: 'Sabarmati Heritage Thali',
    city: 'Ahmedabad',
    description: 'Wholesome Gujarati thali, Surati undhiyu, nylon khaman dhokla, khandvi, and chaas.',
    cuisine: 'Gujarati • Unlimited Thali & Farsan',
    address: 'Commerce Six Roads, Navrangpura, Ahmedabad',
    lat: 23.037,
    lng: 72.56,
    avgPrepMinutes: 12,
    rating: 4.8,
    reviewCount: 685,
    operatingHours: '10:30 AM - 10:45 PM',
    minOrderCents: 14900,
    deliveryFeeCents: 2000,
    promoBadge: 'PURE VEG',
    deliveryTimeLabel: '22-28 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-22?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-22?_a=BAMASyX00',
    items: buildItems(310, [
      ['Grand Indian Regional Thali', 'Festive thali with curries, dals, assorted breads, sweets, and pickles.', 'Meals', 34900, 14, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-148?_a=BAMASyX00'],
      ['Surati Winter Undhiyu', 'Slow-cooked seasonal vegetables & muthiya in green garlic masala.', 'Mains', 26900, 12, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-149?_a=BAMASyX00'],
      ['Nylon Khaman Dhokla', 'Fluffy steamed chickpea cakes tempered with mustard & curry leaves.', 'Farsan', 12900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-150?_a=BAMASyX00'],
      ['Spiced Tempered Besan Dhokla', 'Soft tangy savory dhokla garnished with coconut and coriander.', 'Farsan', 11900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-151?_a=BAMASyX00'],
      ['Silky Gujarati Khandvi', 'Hand-rolled yogurt-gram flour pinwheels with sesame tempering.', 'Farsan', 13900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-152?_a=BAMASyX00'],
      ['Comfort Ghee Dal Khichdi', 'Wholesome moong-dal rice tempered with roasted cumin and desi ghee.', 'Meals', 21900, 11, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-153?_a=BAMASyX00'],
      ['Rajwadi Roasted Cumin Chaas', 'Chilled spiced buttermilk tempered with fresh coriander.', 'Beverages', 7900, 3, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-154?_a=BAMASyX00']
    ])
  },
  {
    id: rid(23),
    ownerUserId: OWNER_2,
    name: 'Manek Chowk Tawa & Chaat',
    city: 'Ahmedabad',
    description: 'Late-night Kutchi dabeli, crisp pani puri shots, sev puri, ragda pattice, and mint chaas.',
    cuisine: 'Street Food • Sandwiches & Chaat',
    address: 'CG Road, Ellisbridge, Ahmedabad',
    lat: 23.0279,
    lng: 72.5594,
    avgPrepMinutes: 10,
    rating: 4.6,
    reviewCount: 512,
    operatingHours: '11:00 AM - 02:00 AM',
    minOrderCents: 9900,
    deliveryFeeCents: 2000,
    promoBadge: 'LATE NIGHT',
    deliveryTimeLabel: '18-26 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-23?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-23?_a=BAMASyX00',
    items: buildItems(320, [
      ['Butter Kutchi Dabeli (2 pcs)', 'Sweet-spicy potato filling stuffed with pomegranate & spiced peanuts.', 'Street', 11900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-155?_a=BAMASyX00'],
      ['Spiced Peanut Dabeli Classic', 'Warm toasted bun stuffed with tamarind masala and crispy sev.', 'Street', 10900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-156?_a=BAMASyX00'],
      ['Ahmedabad Street Ragda Pattice', 'Crisp golden potato tikkis topped with spicy white peas & chutneys.', 'Chaat', 14900, 8, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-157?_a=BAMASyX00'],
      ['Pani Puri Mint Shots', 'Crispy hollow puris served with chilled cilantro-mint teekha water.', 'Chaat', 12900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-158?_a=BAMASyX00'],
      ['Crispy Sev Puri Snack Plate', 'Crunchy flatbread wafers topped with onions, potatoes & dates chutney.', 'Chaat', 13900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-159?_a=BAMASyX00'],
      ['Ghee Griddled Aloo Tikki', 'Pan-seared spiced potato patties served with tamarind glaze.', 'Chaat', 13900, 7, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-160?_a=BAMASyX00'],
      ['Mint Masala Buttermilk Chaas', 'Refreshing salted mint buttermilk topped with roasted jeera.', 'Beverages', 8900, 3, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-161?_a=BAMASyX00']
    ])
  },
  {
    id: rid(24),
    ownerUserId: OWNER_2,
    name: 'Saffron Gelato & Waffle Bar',
    city: 'Ahmedabad',
    description: 'Hand-churned malai kulfi, falooda, baked cheesecake, shakes, and Vietnamese iced coffee.',
    cuisine: 'Desserts • Ice Cream & Shakes',
    address: 'SG Highway, Bodakdev, Ahmedabad',
    lat: 23.0469,
    lng: 72.507,
    avgPrepMinutes: 8,
    rating: 4.8,
    reviewCount: 388,
    operatingHours: '12:00 PM - 01:30 AM',
    minOrderCents: 13900,
    deliveryFeeCents: 2500,
    promoBadge: 'DESSERT BAR',
    deliveryTimeLabel: '18-24 min',
    coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-24?_a=BAMASyX00',
    logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-24?_a=BAMASyX00',
    items: buildItems(330, [
      ['Handmade Malai Kulfi', 'Rich slow-reduced milk kulfi finished with cardamom & slivers.', 'Ice Cream', 14900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-162?_a=BAMASyX00'],
      ['Rose Kulfi Falooda Jar', 'Chilled rose vermicelli layered over malai kulfi & chia seeds.', 'Desserts', 19900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-163?_a=BAMASyX00'],
      ['Fresh Plain Baked Cheesecake', 'Classic velvety cream-cheese tart with crisp butter biscuit crust.', 'Desserts', 22900, 6, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-164?_a=BAMASyX00'],
      ['Chilled Iced Cappuccino Freddo', 'Rich espresso shaken frothy over ice with cold foam.', 'Beverages', 16900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-165?_a=BAMASyX00'],
      ['Vietnamese Condensed Iced Coffee', 'Strong dark roast poured over sweet condensed milk and ice.', 'Beverages', 17900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-166?_a=BAMASyX00'],
      ['Creamy Berry Milkshake', 'Fresh strawberries spun with vanilla ice cream & whipped cream.', 'Beverages', 18900, 5, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-167?_a=BAMASyX00'],
      ['Fresh Peach Iced Tea', 'Brewed black tea infused with ripe peach nectar over ice.', 'Beverages', 14900, 4, true, 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-168?_a=BAMASyX00']
    ])
  }
];
