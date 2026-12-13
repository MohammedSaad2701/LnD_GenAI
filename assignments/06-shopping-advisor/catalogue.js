const products = [
  { id: 1, name: 'Lenovo IdeaPad', category: 'laptop', price: 45000, stock: 8, ram: '8GB' },
  { id: 2, name: 'ASUS Vivobook', category: 'laptop', price: 55000, stock: 5, ram: '16GB' },
  { id: 3, name: 'MacBook Air', category: 'laptop', price: 90000, stock: 3, ram: '16GB' },
  { id: 4, name: 'Dell Inspiron', category: 'laptop', price: 60000, stock: 0, ram: '16GB' },
  { id: 5, name: 'Logitech Mouse', category: 'accessories', price: 1500, stock: 20 },
  { id: 6, name: 'Mechanical Keyboard', category: 'accessories', price: 3500, stock: 12 },
];

export const currency = 'INR';

function normalize(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function searchProduct(productName) {
  const name = normalize(productName);
  if (!name) {
    return null;
  }

  const exact = products.find((product) => normalize(product.name) === name);
  if (exact) {
    return { ...exact };
  }

  const matches = products.filter((product) => normalize(product.name).includes(name));
  return matches.length === 1 ? { ...matches[0] } : null;
}

export function filterProducts({ category, maxPrice, minRamGB }) {
  const key = normalize(category);
  const categoryAliases = { laptops: 'laptop', accessory: 'accessories' };
  const categoryKey = Object.hasOwn(categoryAliases, key) ? categoryAliases[key] : key;

  return products.filter((product) => {
    const match = /^(\d+)\s*GB$/i.exec(product.ram ?? '');
    const ramGB = match ? Number(match[1]) : 0;
    return product.category === categoryKey &&
      (maxPrice === undefined || product.price <= maxPrice) &&
      (minRamGB === undefined || ramGB >= minRamGB);
  }).map((product) => ({ ...product }));
}

export function checkStock(productName) {
  const product = searchProduct(productName);
  return product ? {
    found: true,
    name: product.name,
    stock: product.stock,
    available: product.stock > 0,
  } : { found: false, productName };
}

export function calculateBundle({ items, maxPrice }) {
  const quantities = new Map();
  const unmatched = [];

  for (const { productName, quantity } of items) {
    const product = searchProduct(productName);
    if (!product) {
      unmatched.push(productName);
      continue;
    }
    const combinedQuantity = (quantities.get(product.id)?.quantity ?? 0) + quantity;
    quantities.set(product.id, { product, quantity: combinedQuantity });
  }

  const lines = Array.from(quantities.values(), ({ product, quantity }) => ({
    name: product.name,
    quantity,
    stock: product.stock,
    available: product.stock >= quantity,
    unitPrice: product.price,
    subtotal: product.price * quantity,
  }));

  const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
  if (!Number.isSafeInteger(subtotal)) {
    throw new RangeError('The bundle exceeds the supported total range.');
  }
  const complete = unmatched.length === 0;
  return {
    currency,
    items: lines,
    unmatched,
    total: complete ? subtotal : null,
    available: complete && lines.every((line) => line.available),
    maxPrice: maxPrice ?? null,
    withinBudget: complete && maxPrice !== undefined ? subtotal <= maxPrice : null,
  };
}
