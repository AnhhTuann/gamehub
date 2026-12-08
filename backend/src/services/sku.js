const { maxUnitPrice, moneyView, normalize } = require('./money');
const { AppError } = require('../shared/errors');

const skuInclude = {
  edition: true,
  platform: true,
  store: true,
  price: true,
  inventory: true,
};

function skuMoney(sku) {
  return moneyView(
    sku?.price?.amount,
    null,
    sku?.price?.currencyCode,
    maxUnitPrice,
  );
}

function saleIssue(sku) {
  if (!sku) return 'PRODUCT_UNAVAILABLE';
  if (!skuMoney(sku).currency) return 'CURRENCY_UNAVAILABLE';
  if (
    sku.status !== 'ACTIVE' ||
    !sku.verified ||
    !sku.edition.verified ||
    !sku.platform ||
    !sku.store ||
    sku.regionCode !== 'GLOBAL' ||
    !sku.activation?.trim() ||
    !sku.inventory
  )
    return 'PRODUCT_UNAVAILABLE';
  return null;
}

function sellableUnit(sku) {
  const issue = saleIssue(sku);
  if (issue) throw new AppError(issue, 'Product is unavailable for purchase');
  return normalize(sku.price.amount, sku.price.currencyCode, {
    limit: maxUnitPrice,
  });
}

function purchaseSnapshot(item) {
  const { sku, game, unit } = item;
  return {
    gameId: game.id,
    gameTitle: game.title,
    skuId: sku.id,
    skuCode: sku.code,
    edition: sku.edition.name,
    platform: sku.platform.name,
    store: sku.store.name,
    region: sku.regionCode,
    activation: sku.activation,
    currency: unit.currency,
  };
}

module.exports = {
  skuInclude,
  skuMoney,
  saleIssue,
  sellableUnit,
  purchaseSnapshot,
};
