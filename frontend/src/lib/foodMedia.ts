export interface ResolvedMedia {
  primary: string;
  fallback: string;
  categoryLabel: string;
}

const PHOTO_BY_KEY = {
  chickenBiryani: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-015?_a=BAMASyX00',
  muttonBiryani: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-016?_a=BAMASyX00',
  vegBiryani: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-017?_a=BAMASyX00',
  butterChicken: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-106?_a=BAMASyX00',
  paneerTikka: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-107?_a=BAMASyX00',
  masalaDosa: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-022?_a=BAMASyX00',
  gheeDosa: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-023?_a=BAMASyX00',
  idliVada: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-025?_a=BAMASyX00',
  southMeals: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-026?_a=BAMASyX00',
  gujaratiThali: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-148?_a=BAMASyX00',
  choleBhature: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-113?_a=BAMASyX00',
  vadaPav: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-065?_a=BAMASyX00',
  pavBhaji: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-064?_a=BAMASyX00',
  chaat: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-067?_a=BAMASyX00',
  kathiRoll: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-137?_a=BAMASyX00',
  pizza: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-001?_a=BAMASyX00',
  pasta: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-004?_a=BAMASyX00',
  burger: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-008?_a=BAMASyX00',
  sandwich: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-012?_a=BAMASyX00',
  fries: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-013?_a=BAMASyX00',
  noodles: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-120?_a=BAMASyX00',
  momos: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-126?_a=BAMASyX00',
  friedRice: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-122?_a=BAMASyX00',
  sushi: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-029?_a=BAMASyX00',
  ramen: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-032?_a=BAMASyX00',
  seafood: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-050?_a=BAMASyX00',
  prawnCurry: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-071?_a=BAMASyX00',
  cake: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-078?_a=BAMASyX00',
  brownie: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-014?_a=BAMASyX00',
  coffee: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-028?_a=BAMASyX00',
  icedCoffee: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-083?_a=BAMASyX00',
  mangoLassi: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-119?_a=BAMASyX00',
  icedTea: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-168?_a=BAMASyX00',
  misal: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-085?_a=BAMASyX00',
  kulfi: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-162?_a=BAMASyX00',
  rasmalai: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-143?_a=BAMASyX00'
} as const;

export function resolveFoodMedia(
  nameOrCategory: string,
  secondaryHint = '',
  explicitUrl?: string | null
): ResolvedMedia {
  const categoryMatched = matchDishAsset(nameOrCategory, secondaryHint);
  const trimmed = explicitUrl?.trim() ?? '';
  if (trimmed.length > 0 && !trimmed.toLowerCase().endsWith('.svg')) {
    return {
      primary: trimmed,
      fallback: categoryMatched.fallback,
      categoryLabel: categoryMatched.categoryLabel
    };
  }
  return categoryMatched;
}

function matchDishAsset(nameOrCategory: string, secondaryHint = ''): ResolvedMedia {
  const text = `${nameOrCategory} ${secondaryHint}`.toLowerCase();

  if (text.includes('mutton') && (text.includes('biryani') || text.includes('dum'))) {
    return {
      primary: PHOTO_BY_KEY.muttonBiryani,
      fallback: PHOTO_BY_KEY.chickenBiryani,
      categoryLabel: 'Mutton Biryani'
    };
  }
  if ((text.includes('veg') || text.includes('paneer') || text.includes('subz')) && text.includes('biryani')) {
    return {
      primary: PHOTO_BY_KEY.vegBiryani,
      fallback: PHOTO_BY_KEY.chickenBiryani,
      categoryLabel: 'Veg Biryani'
    };
  }
  if (text.includes('biryani') || text.includes('dum') || text.includes('pulao') || text.includes('mughlai')) {
    return {
      primary: PHOTO_BY_KEY.chickenBiryani,
      fallback: PHOTO_BY_KEY.muttonBiryani,
      categoryLabel: 'Dum Biryani'
    };
  }

  if (text.includes('pav bhaji')) {
    return {
      primary: PHOTO_BY_KEY.pavBhaji,
      fallback: PHOTO_BY_KEY.vadaPav,
      categoryLabel: 'Pav Bhaji'
    };
  }
  if (text.includes('misal')) {
    return {
      primary: PHOTO_BY_KEY.misal,
      fallback: PHOTO_BY_KEY.vadaPav,
      categoryLabel: 'Misal Pav'
    };
  }
  if (text.includes('vada pav') || text.includes('dabeli') || text.includes('bun maska')) {
    return {
      primary: PHOTO_BY_KEY.vadaPav,
      fallback: PHOTO_BY_KEY.pavBhaji,
      categoryLabel: 'Mumbai Street'
    };
  }
  if (text.includes('chole') || text.includes('bhature') || text.includes('kulcha') || text.includes('naan') || text.includes('paratha')) {
    return {
      primary: PHOTO_BY_KEY.choleBhature,
      fallback: PHOTO_BY_KEY.butterChicken,
      categoryLabel: 'North Indian Breads'
    };
  }
  if (text.includes('chaat') || text.includes('puri') || text.includes('sev') || text.includes('dhokla') || text.includes('fafda')) {
    return {
      primary: PHOTO_BY_KEY.chaat,
      fallback: PHOTO_BY_KEY.gujaratiThali,
      categoryLabel: 'Chaat & Farsan'
    };
  }
  if (text.includes('kathi') || text.includes('frankie') || (text.includes('roll') && !text.includes('sushi') && !text.includes('california'))) {
    return {
      primary: PHOTO_BY_KEY.kathiRoll,
      fallback: PHOTO_BY_KEY.paneerTikka,
      categoryLabel: 'Kathi Rolls'
    };
  }
  if (text.includes('gujarati') || text.includes('undhiyu') || text.includes('thali')) {
    return {
      primary: PHOTO_BY_KEY.gujaratiThali,
      fallback: PHOTO_BY_KEY.southMeals,
      categoryLabel: 'Regional Thali'
    };
  }
  if (text.includes('prawn') || text.includes('chingri')) {
    return {
      primary: PHOTO_BY_KEY.prawnCurry,
      fallback: PHOTO_BY_KEY.seafood,
      categoryLabel: 'Coastal Seafood'
    };
  }
  if (text.includes('coastal') || text.includes('fish') || text.includes('appam') || text.includes('pomfret') || text.includes('malabar') || text.includes('seafood')) {
    return {
      primary: PHOTO_BY_KEY.seafood,
      fallback: PHOTO_BY_KEY.prawnCurry,
      categoryLabel: 'Coastal Curry'
    };
  }

  if (text.includes('butter chicken') || text.includes('makhani') || text.includes('kosha') || text.includes('chettinad') || text.includes('curry') || text.includes('korma')) {
    return {
      primary: PHOTO_BY_KEY.butterChicken,
      fallback: PHOTO_BY_KEY.paneerTikka,
      categoryLabel: 'Rich Curries'
    };
  }
  if (text.includes('paneer') || text.includes('tikka') || text.includes('tandoor') || text.includes('kebab')) {
    return {
      primary: PHOTO_BY_KEY.paneerTikka,
      fallback: PHOTO_BY_KEY.butterChicken,
      categoryLabel: 'Tandoor & Paneer'
    };
  }

  if (text.includes('ghee') && text.includes('dosa')) {
    return {
      primary: PHOTO_BY_KEY.gheeDosa,
      fallback: PHOTO_BY_KEY.masalaDosa,
      categoryLabel: 'Ghee Dosa'
    };
  }
  if (text.includes('dosa') || text.includes('uttapam') || text.includes('roast')) {
    return {
      primary: PHOTO_BY_KEY.masalaDosa,
      fallback: PHOTO_BY_KEY.gheeDosa,
      categoryLabel: 'Dosa'
    };
  }
  if (text.includes('idli') || text.includes('vada') || text.includes('pongal') || text.includes('tiffin')) {
    return {
      primary: PHOTO_BY_KEY.idliVada,
      fallback: PHOTO_BY_KEY.southMeals,
      categoryLabel: 'Idli & Vada'
    };
  }
  if (text.includes('south indian') || text.includes('bisi bele') || text.includes('meals') || text.includes('curd rice')) {
    return {
      primary: PHOTO_BY_KEY.southMeals,
      fallback: PHOTO_BY_KEY.masalaDosa,
      categoryLabel: 'South Indian Meals'
    };
  }

  if (text.includes('momo') || text.includes('dumpling') || text.includes('gyoza')) {
    return {
      primary: PHOTO_BY_KEY.momos,
      fallback: PHOTO_BY_KEY.noodles,
      categoryLabel: 'Momos & Dimsum'
    };
  }
  if (text.includes('fried rice') || (text.includes('rice') && text.includes('wok'))) {
    return {
      primary: PHOTO_BY_KEY.friedRice,
      fallback: PHOTO_BY_KEY.noodles,
      categoryLabel: 'Fried Rice'
    };
  }
  if (text.includes('noodle') || text.includes('hakka') || text.includes('schezwan') || text.includes('chinese') || text.includes('wok') || text.includes('manchurian')) {
    return {
      primary: PHOTO_BY_KEY.noodles,
      fallback: PHOTO_BY_KEY.friedRice,
      categoryLabel: 'Wok Noodles'
    };
  }

  if (text.includes('ramen') || text.includes('broth') || text.includes('udon')) {
    return {
      primary: PHOTO_BY_KEY.ramen,
      fallback: PHOTO_BY_KEY.noodles,
      categoryLabel: 'Ramen'
    };
  }
  if (text.includes('sushi') || text.includes('maki') || text.includes('nigiri') || text.includes('uramaki')) {
    return {
      primary: PHOTO_BY_KEY.sushi,
      fallback: PHOTO_BY_KEY.ramen,
      categoryLabel: 'Sushi'
    };
  }

  if (text.includes('pasta') || text.includes('penne') || text.includes('risotto') || text.includes('lasagna')) {
    return {
      primary: PHOTO_BY_KEY.pasta,
      fallback: PHOTO_BY_KEY.pizza,
      categoryLabel: 'Pasta'
    };
  }

  if (text.includes('brownie') || text.includes('fudge')) {
    return {
      primary: PHOTO_BY_KEY.brownie,
      fallback: PHOTO_BY_KEY.cake,
      categoryLabel: 'Brownies'
    };
  }
  if (text.includes('rasmalai') || text.includes('rasgulla') || text.includes('mishti') || text.includes('sandesh')) {
    return {
      primary: PHOTO_BY_KEY.rasmalai,
      fallback: PHOTO_BY_KEY.kulfi,
      categoryLabel: 'Indian Sweets'
    };
  }
  if (text.includes('cake') || text.includes('lava') || text.includes('tiramisu') || text.includes('waffle') || text.includes('dessert') || text.includes('sweet') || text.includes('jalebi') || text.includes('jamun')) {
    return {
      primary: PHOTO_BY_KEY.cake,
      fallback: PHOTO_BY_KEY.brownie,
      categoryLabel: 'Desserts & Bakes'
    };
  }
  if (text.includes('kulfi') || text.includes('falooda') || text.includes('shrikhand')) {
    return {
      primary: PHOTO_BY_KEY.kulfi,
      fallback: PHOTO_BY_KEY.mangoLassi,
      categoryLabel: 'Kulfi & Gelato'
    };
  }
  if (text.includes('ice cream') || text.includes('gelato') || text.includes('lassi') || text.includes('mastani')) {
    return {
      primary: PHOTO_BY_KEY.mangoLassi,
      fallback: PHOTO_BY_KEY.kulfi,
      categoryLabel: 'Gelato & Lassi'
    };
  }

  if (text.includes('iced') || text.includes('cold') || text.includes('cooler') || text.includes('soda') || text.includes('mojito') || text.includes('solkadhi')) {
    return {
      primary: text.includes('tea') ? PHOTO_BY_KEY.icedTea : PHOTO_BY_KEY.icedCoffee,
      fallback: PHOTO_BY_KEY.coffee,
      categoryLabel: 'Cold Beverages'
    };
  }
  if (text.includes('coffee') || text.includes('kaapi') || text.includes('espresso') || text.includes('cappuccino') || text.includes('latte') || text.includes('mocha') || text.includes('tea') || text.includes('chai')) {
    return {
      primary: PHOTO_BY_KEY.coffee,
      fallback: PHOTO_BY_KEY.icedCoffee,
      categoryLabel: 'Coffee & Chai'
    };
  }

  if (text.includes('sandwich') || text.includes('panini') || text.includes('sub') || text.includes('wrap') || text.includes('club') || text.includes('toast')) {
    return {
      primary: PHOTO_BY_KEY.sandwich,
      fallback: PHOTO_BY_KEY.burger,
      categoryLabel: 'Sandwiches'
    };
  }
  if (text.includes('fries') || text.includes('garlic bread') || text.includes('sides')) {
    return {
      primary: PHOTO_BY_KEY.fries,
      fallback: PHOTO_BY_KEY.burger,
      categoryLabel: 'Sides'
    };
  }

  if (text.includes('burger') || text.includes('smash') || text.includes('patty')) {
    return {
      primary: PHOTO_BY_KEY.burger,
      fallback: PHOTO_BY_KEY.fries,
      categoryLabel: 'Burgers'
    };
  }

  if (text.includes('pizza') || text.includes('margherita') || text.includes('pepperoni') || text.includes('burrata')) {
    return {
      primary: PHOTO_BY_KEY.pizza,
      fallback: PHOTO_BY_KEY.pasta,
      categoryLabel: 'Pizza'
    };
  }

  return {
    primary: PHOTO_BY_KEY.southMeals,
    fallback: PHOTO_BY_KEY.butterChicken,
    categoryLabel: 'Chef Special'
  };
}

export function resolveRestaurantCover(cuisineOrName: string, explicitCoverUrl?: string | null): string {
  const trimmed = explicitCoverUrl?.trim() ?? '';
  if (trimmed.length > 0 && !trimmed.toLowerCase().endsWith('.svg')) {
    return trimmed;
  }
  const text = cuisineOrName.toLowerCase();
  if (text.includes('pizza') || text.includes('italian') || text.includes('napoli')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-01?_a=BAMASyX00';
  if (text.includes('burger') || text.includes('smash') || text.includes('american')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-02?_a=BAMASyX00';
  if (text.includes('biryani') || text.includes('hyderabadi') || text.includes('deccan')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03?_a=BAMASyX00';
  if (text.includes('south indian') || text.includes('dosa') || text.includes('vidyarthi')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-04?_a=BAMASyX00';
  if (text.includes('sushi') || text.includes('ramen') || text.includes('japanese')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-05?_a=BAMASyX00';
  if (text.includes('chettinad') || text.includes('meals')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-07?_a=BAMASyX00';
  if (text.includes('coastal') || text.includes('seafood') || text.includes('konkan') || text.includes('malabar')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-08?_a=BAMASyX00';
  if (text.includes('pav') || text.includes('misal')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-10?_a=BAMASyX00';
  if (text.includes('dessert') || text.includes('bakery') || text.includes('cafe')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-12?_a=BAMASyX00';
  if (text.includes('north indian') || text.includes('tandoor') || text.includes('copper')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-16?_a=BAMASyX00';
  if (text.includes('chaat') || text.includes('street') || text.includes('chole')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-17?_a=BAMASyX00';
  if (text.includes('chinese') || text.includes('wok')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-18?_a=BAMASyX00';
  if (text.includes('bengali') || text.includes('park street')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-19?_a=BAMASyX00';
  if (text.includes('gujarati') || text.includes('sabarmati')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-22?_a=BAMASyX00';
  if (text.includes('gelato') || text.includes('ice cream')) return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-24?_a=BAMASyX00';
  return 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03?_a=BAMASyX00';
}

export function resolveRestaurantLogo(cuisineOrName: string, explicitLogoUrl?: string | null): string {
  const trimmed = explicitLogoUrl?.trim() ?? '';
  if (trimmed.length > 0 && !trimmed.toLowerCase().endsWith('.svg')) {
    return trimmed;
  }
  return resolveRestaurantCover(cuisineOrName);
}

export function getDishGradient(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes('pizza')) return 'from-rose-600/35 via-amber-500/20 to-[#111629]';
  if (lower.includes('burger')) return 'from-amber-600/35 via-orange-600/20 to-[#111629]';
  if (lower.includes('biryani')) return 'from-emerald-600/30 via-amber-500/20 to-[#111629]';
  if (lower.includes('dosa') || lower.includes('idli') || lower.includes('meal')) {
    return 'from-emerald-700/30 via-yellow-500/15 to-[#111629]';
  }
  if (lower.includes('chinese') || lower.includes('noodle') || lower.includes('rice')) {
    return 'from-red-600/30 via-amber-500/15 to-[#111629]';
  }
  if (lower.includes('dessert') || lower.includes('cake') || lower.includes('brownie') || lower.includes('ice cream')) {
    return 'from-fuchsia-600/30 via-rose-500/15 to-[#111629]';
  }
  if (lower.includes('beverage') || lower.includes('coffee')) {
    return 'from-cyan-600/30 via-amber-600/15 to-[#111629]';
  }
  if (lower.includes('sushi') || lower.includes('ramen')) {
    return 'from-cyan-600/30 via-indigo-600/20 to-[#111629]';
  }
  return 'from-slate-700/30 via-slate-800/20 to-[#111629]';
}
