// Navigation
export const NAV_ITEMS = [
  { id: 'items', label: 'Items', path: '/items' },
  { id: 'recipes', label: 'Recipes', path: '/recipes' },
  { id: 'menu-items', label: 'Menu Items', path: '/menu-items' },
  { id: 'find-replace', label: 'Find & Replace', path: '/find-replace' },
  { id: 'item-configuration', label: 'Item Configuration', path: '/item-configuration' }
];

// District Information
export const DISTRICT_ID = '123456';

// Filter Options
export const STATUS_OPTIONS = ['All', 'Active', 'Pending Deactivation', 'Inactive'];
export const TAG_OPTIONS = ['Dairy', 'Vegetable', 'Fruit'];

// Menu Items and their units
export interface MenuItemUnit {
  amount: string;
  description: string;
}

export interface MenuItem {
  name: string;
  units: MenuItemUnit[];
}

// export const MENU_ITEMS: MenuItem[] = [
//   {
//     name: 'Salt',
//     units: [
//       { amount: '1/4', description: 'Teaspoon' },
//       { amount: '1/2', description: 'Teaspoon' },
//       { amount: '1', description: 'Teaspoon' },
//       { amount: '1', description: 'Tablespoon' }
//     ]
//   },
//   {
//     name: 'Flour',
//     units: [
//       { amount: '1/4', description: 'Cup' },
//       { amount: '1/2', description: 'Cup' },
//       { amount: '1', description: 'Cup' },
//       { amount: '1', description: 'Pound' }
//     ]
//   },
//   {
//     name: 'Minced Garlic',
//     units: [
//       { amount: '1/2', description: 'Teaspoon' },
//       { amount: '1', description: 'Teaspoon' },
//       { amount: '1', description: 'Tablespoon' }
//     ]
//   },
//   {
//     name: 'White Milk',
//     units: [
//       { amount: '1/2', description: 'Cup' },
//       { amount: '1', description: 'Cup' },
//       { amount: '1', description: 'Quart' },
//       { amount: '1', description: 'Gallon' }
//     ]
//   }
// ];

// export const INGREDIENTS = MENU_ITEMS.map(item => item.name);

// Recipe AI Options
export const FORMAT_OPTIONS = ['Titan', 'NutriKids'];

// HACCP Process Options
// export type HACCPOption = 'None' | 'No Cook' | 'Same day service' | 'Complex food';
// export const HACCP_OPTIONS: HACCPOption[] = ['None', 'No Cook', 'Same day service', 'Complex food'];

// Recipe Tags
// export const RECIPE_TAGS = [
//   'Alaska Native Foods',
//   'American Indian',
//   'American Indian/Alaska Native Foods',
//   'Baby Foods',
//   'Baked Products',
//   'Baking Supply',
//   'Beef Products',
//   'Beverages',
//   'Bread',
//   'Breakfast Cereals',
//   'Butter',
//   'Cereal Grains',
//   'Chicken - Prepared/Processed',
//   'Dairy',
//   'Desserts',
//   'Dressings/Dips',
//   'Drinks',
//   'Egg Products',
//   'Entrees',
//   'Fast Foods',
//   'Fats',
//   'Finfish',
//   'Flavor Milk',
//   'Fruit Juices',
//   'Fruits',
//   'Game Products',
//   'Gravies',
//   'Herbs',
//   'Herbs/Seasoning',
//   'Juicy fruit',
//   'Lamb',
//   'Legume Products',
//   'Legumes',
//   'Luncheon Meats',
//   'Meals',
//   'New Item',
//   'Nut',
//   'Shellfish Products',
//   'Side Dishes',
//   'Snacks',
//   'Soups',
//   'Spices',
//   'Sweets',
//   'Syrups',
//   'Veal',
//   'Vegetable Based Products',
//   'Vegetable Products',
//   'Vegetables'
// ];

// // Serving Descriptions
// export const SERVING_DESCRIPTIONS = [
//   'Bag',
//   'Barrel',
//   'Bottle',
//   'Box',
//   'Bunch',
//   'Bun',
//   'Can',
//   'Carton',
//   'Case',
//   'Container',
//   'Cup',
//   'Each',
//   'Flat',
//   'Fluid Ounce',
//   'Gallon',
//   'Gram',
//   'Kit',
//   'Milliliter',
//   'no. 6 Scoop',
//   'no. 8 Scoop',
//   'no. 10 Scoop',
//   'no. 12 Scoop',
//   'no. 16 Scoop',
//   'no. 20 Scoop',
//   'no. 24 Scoop',
//   'no. 30 Scoop',
//   'no. 40 Scoop',
//   'no. 50 Scoop',
//   'no. 60 Scoop',
//   'no. 70 Scoop',
//   'no. 100 Scoop',
//   'Ounce',
//   'Packet',
//   'Package',
//   'Pan',
//   'Piece',
//   'Pint',
//   'Pound',
//   'Pouch',
//   'Quart',
//   'Roll',
//   'Scoop',
//   'Slice',
//   'Tablespoon',
//   'Teaspoon',
//   'Tray',
//   'Wedge'
// ];

// Types for Measure API
export interface MeasureApiType {
  id: string;
  name: string;
  description: string;
  measureDescription?: string;
  itemMeasureId?: string;
  measureId?: string;
  weightInGrams?: number;
  secondary?: SecondaryMeasureApiType[];
}

export interface SecondaryMeasureApiType {
  id: string;
  name: string;
  description: string;
  conversionFactor: number;
  measureDescription?: string;
  measureId?: string;
}

export interface Ingredient {
  // Source fields: Always represent original ingredient data from FileData API
  name: string; // Original source ingredient name (never changes after initial load)
  description: string; // Original source ingredient description (never changes after initial load)
  quantity: string | string[]; // Original source quantity (never changes after initial load) - can be string or array for multiple quantities
  
  // Matched ingredient data (from OnBoardAI matching)
  scMenuItem: string; // Matched ingredient name from OnBoardAI
  scAmount: string;
  scDescription: string;
  stepNumber: number;
  primaryUnit: string;
  primaryMeasure: string;
  measureOptions: MeasureApiType[];
  selectedMeasure: MeasureApiType | null;
  secondaryMeasures: SecondaryMeasureApiType[];
  selectedSecondaryMeasure: SecondaryMeasureApiType | null;
  selectedSecondaryUnit: string;
  secondaryMeasureAmount: string; // Made required instead of optional
  itemId?: string;
  RecipeId?: string | null;
  showSecondary: boolean;
}

export const EMPTY_INGREDIENT: Ingredient = {
  name: '',
  description: '',
  quantity: '',
  scMenuItem: '',
  scAmount: '',
  scDescription: '',
  stepNumber: 1,
  primaryUnit: '',
  primaryMeasure: '',
  measureOptions: [],
  selectedMeasure: null,
  secondaryMeasures: [],
  selectedSecondaryMeasure: null,
  selectedSecondaryUnit: '',
  secondaryMeasureAmount: '',
  itemId: '',
  showSecondary: false,
};

// export const SAMPLE_INGREDIENTS: Ingredient[] = [
//   { 
//     name: 'Salt', 
//     description: 'Salt', 
//     quantity: '1 teaspoon', 
//     scMenuItem: 'Salt', 
//     scAmount: '1', 
//     scDescription: 'Teaspoon', 
//     stepNumber: 0, 
//     primaryUnit: 'Teaspoon',
//     primaryMeasure: '1',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Flour', 
//     description: 'Flour', 
//     quantity: '2 cups', 
//     scMenuItem: 'Flour', 
//     scAmount: '2', 
//     scDescription: 'Cup', 
//     stepNumber: 0, 
//     primaryUnit: 'Cup',
//     primaryMeasure: '2',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Sugar', 
//     description: 'Sugar', 
//     quantity: '1/2 cup', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Cup',
//     primaryMeasure: '1/2',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Black Pepper', 
//     description: 'Black Pepper', 
//     quantity: '1/4 teaspoon', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Teaspoon',
//     primaryMeasure: '1/4',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Olive Oil', 
//     description: 'Olive Oil', 
//     quantity: '2 tablespoons', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Tablespoon',
//     primaryMeasure: '2',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Garlic', 
//     description: 'Garlic', 
//     quantity: '3 cloves', 
//     scMenuItem: 'Minced Garlic', 
//     scAmount: '3', 
//     scDescription: 'Teaspoon', 
//     stepNumber: 0, 
//     primaryUnit: 'Clove',
//     primaryMeasure: '3',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Onion', 
//     description: 'Onion', 
//     quantity: '1 medium', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Each',
//     primaryMeasure: '1',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Butter', 
//     description: 'Butter', 
//     quantity: '1/4 cup', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Cup',
//     primaryMeasure: '1/4',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Milk', 
//     description: 'Milk', 
//     quantity: '1 cup', 
//     scMenuItem: 'White Milk', 
//     scAmount: '1', 
//     scDescription: 'Cup', 
//     stepNumber: 0, 
//     primaryUnit: 'Cup',
//     primaryMeasure: '1',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   },
//   { 
//     name: 'Eggs', 
//     description: 'Eggs', 
//     quantity: '2 large', 
//     scMenuItem: '', 
//     scAmount: '', 
//     scDescription: '', 
//     stepNumber: 0, 
//     primaryUnit: 'Each',
//     primaryMeasure: '2',
//     measureOptions: [], 
//     selectedMeasure: null, 
//     secondaryMeasures: [], 
//     selectedSecondaryMeasure: null,
//     selectedSecondaryUnit: '',
//     secondaryMeasureAmount: '',
//     itemId: '',
//     showSecondary: false
//   }
// ];