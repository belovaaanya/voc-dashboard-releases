


export const AS_PRODUCT_KEY = 'voc.asProduct';

let allowed = false;
let asProduct = false;

function storedAsProduct() {
  try {
    return globalThis.localStorage?.getItem(AS_PRODUCT_KEY) === '1';
  } catch {
    return false;
  }
}

 
export function setDeveloperAllowed(on) {
  allowed = on === true;
  asProduct = allowed && storedAsProduct();
}

export const isDeveloperAllowed = () => allowed;
 
export const isDeveloperMode = () => allowed && !asProduct;
export const isViewingAsProduct = () => allowed && asProduct;

 
export function setViewAsProduct(on) {
  if (!allowed) return;
  asProduct = on === true;
  try {
    if (asProduct) globalThis.localStorage?.setItem(AS_PRODUCT_KEY, '1');
    else globalThis.localStorage?.removeItem(AS_PRODUCT_KEY);
  } catch {
     
  }
}
