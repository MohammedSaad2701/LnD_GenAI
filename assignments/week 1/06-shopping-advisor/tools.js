import { tool } from 'langchain';
import { z } from 'zod';
import { calculateBundle, checkStock, currency, filterProducts, searchProduct } from './catalogue.js';

const productName = z.string().trim().min(1).describe('The product name as listed in the store catalogue.');
const maxPrice = z.number().nonnegative().optional().describe('Inclusive price ceiling in INR.');

function createCatalogueTool(name, description, schema, lookup) {
  return tool((input) => {
    console.info('Shopping tool executed', { name, input });
    return lookup(input);
  }, { name, description, schema });
}

export const searchProductTool = createCatalogueTool(
  'search_product',
  'Find a named product in the store and return its listed price, stock and known specifications.',
  z.strictObject({ productName }),
  ({ productName: name }) => {
    const product = searchProduct(name);
    return { currency, found: product !== null, product };
  },
);

export const filterProductsTool = createCatalogueTool(
  'filter_products',
  'Find store products in one category subject to an inclusive budget and optional RAM minimum. Stock counts are included for all matches.',
  z.strictObject({
    category: z.string().trim().min(1).describe('Store category, such as laptop or accessories.'),
    maxPrice,
    minRamGB: z.number().int().positive().optional().describe('Minimum RAM capacity in GB.'),
  }),
  (criteria) => ({ currency, products: filterProducts(criteria) }),
);

export const checkStockTool = createCatalogueTool(
  'check_stock',
  'Check store availability and stock count for a named product.',
  z.strictObject({ productName }),
  ({ productName: name }) => checkStock(name),
);

export const calculateBundleTool = createCatalogueTool(
  'calculate_bundle',
  'Quote the combined store price of selected products and quantities. Check aggregate stock and an optional total budget.',
  z.strictObject({
    items: z.array(z.strictObject({ productName, quantity: z.number().int().positive() })).min(1),
    maxPrice,
  }),
  calculateBundle,
);
