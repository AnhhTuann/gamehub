const typeDefs = `#graphql
  enum MoneyVerification {
    VERIFIED_CURRENCY
    UNKNOWN_CURRENCY
    INVALID_AMOUNT
  }

  type Money {
    amount: String
    currency: String
    verification: MoneyVerification!
  }

  type User {
    id: ID!
    email: String!
    name: String!
    phone: String
    address: String
    role: String!
    isActive: Boolean!
    createdAt: String!
  }

  type AuthPayload {
    token: String @deprecated(reason: "Browser sessions use an HttpOnly cookie")
    expiresAt: String!
    user: User!
  }

  type Genre {
    id: ID!
    rawgId: Int
    name: String!
    slug: String!
  }

  type Game {
    coverAttribution: String
    matchedSkuId: ID
    id: ID!
    rawgId: Int
    title: String!
    description: String
    image: String
    price: Float! @deprecated(reason: "Historical Float. Use priceMoney")
    purchasePrice: Float @deprecated(reason: "Use priceMoney")
    priceMoney: Money!
    rating: Float!
    released: String
    createdAt: String!
    stockQuantity: Int! @deprecated(reason: "Use SKU availability")
    genre: Genre @deprecated(reason: "Use genres")
    genres: [Genre!]!
    developers: [Developer!]!
    publishers: [Publisher!]!
    platforms: [Platform!]!
    editions: [GameEdition!]!
    variants: [ProductSKU!]!
    media: [GameMedia!]!
    metadataAttribution: String
    addedBy: User
  }

  type Developer { id: ID! name: String! }
  type Publisher { id: ID! name: String! }
  type Platform { id: ID! code: String! name: String! }
  type DistributionStore { id: ID! code: String! name: String! }
  type GameEdition { id: ID! name: String verified: Boolean! }
  type GameMedia { id: ID! kind: String! url: String! attribution: String verified: Boolean! }
  type ProductPrice { money: Money! }
  type InventoryAvailability { inStock: Boolean! }
  type ProductSKU {
    id: ID!
    code: String!
    edition: GameEdition!
    platform: Platform
    store: DistributionStore
    regionCode: String
    activation: String
    price: ProductPrice!
    availability: InventoryAvailability!
    checkoutIssue: String
  }

  type PurchaseSnapshot {
    gameId: ID!
    gameTitle: String!
    skuId: ID!
    skuCode: String!
    edition: String!
    platform: String!
    store: String!
    region: String!
    activation: String!
    currency: String!
  }

  type CartItem {
    id: ID!
    cartId: ID!
    sku: ProductSKU
    maxQuantity: Int!
    unitPrice: Float @deprecated(reason: "Use unitMoney")
    lineTotal: Float @deprecated(reason: "Use lineMoney")
    unitMoney: Money!
    lineMoney: Money
    game: Game!
    quantity: Int!
  }

  type Cart {
    id: ID!
    userId: ID
    totalAmount: Float @deprecated(reason: "Use totalMoney")
    totalMoney: Money
    checkoutIssue: String
    quote: String!
    items: [CartItem!]!
  }

  type OrderItem {
    id: ID!
    orderId: ID!
    purchaseSnapshot: PurchaseSnapshot
    game: Game!
    quantity: Int!
    price: Float @deprecated(reason: "Use unitMoney")
    unitMoney: Money!
  }

  type Order {
    id: ID!
    customerName: String!
    customerPhone: String!
    customerAddress: String
    status: String!
    totalAmount: Float @deprecated(reason: "Use totalMoney")
    discount: Float @deprecated(reason: "Use discountMoney")
    shippingFee: Float @deprecated(reason: "Use shippingMoney")
    totalMoney: Money!
    discountMoney: Money!
    shippingMoney: Money!
    reservationExpiresAt: String
    itemCount: Int!
    items(first: Int = 50, offset: Int = 0): [OrderItem!]!
    createdAt: String!
  }

  enum CatalogSort { RELEVANCE NEWEST TITLE_ASC TITLE_DESC RATING_DESC RELEASE_DATE_DESC RELEASE_DATE_ASC PRICE_ASC PRICE_DESC }
  input CatalogFilterInput {
    genreIds: [ID!]
    developerIds: [ID!]
    publisherIds: [ID!]
    platformIds: [ID!]
    targetPlatformIds: [ID!]
    storeIds: [ID!]
    editionIds: [ID!]
    minYear: Int
    maxYear: Int
    minRating: Float
    maxRating: Float
    currency: String
    minPrice: String
    maxPrice: String
    availableOnly: Boolean
    sellableOnly: Boolean
  }
  type CatalogFacet { kind: String! id: ID! name: String! count: Int! }
  type CatalogSuggestion { coverAttribution: String id: ID! title: String! image: String metadataAttribution: String }
  type CatalogPage {
    items: [Game!]!
    nextCursor: ID
  }

  type OrderHistory {
    items: [Order!]!
    nextCursor: ID
  }

  type ExternalDeal {
    dealId: ID!
    title: String!
    storeName: String
    salePrice: String!
    normalPrice: String!
    currency: String!
    retrievedAt: String!
    url: String!
  }

  type Query {
    externalDeals: [ExternalDeal!]
    users: [User!]!
    user(id: ID!): User
    me: User
    sessionExpiresAt: String
    canViewAdmin: Boolean!

    games(first: Int = 20, after: ID): [Game!]!
    catalogPage(first: Int = 20, after: ID, search: String, filter: CatalogFilterInput, sort: CatalogSort): CatalogPage!
    catalogSuggestions(search: String!): [CatalogSuggestion!]!
    catalogFacets(search: String, filter: CatalogFilterInput, optionSearch: String): [CatalogFacet!]!
    game(id: ID!): Game
    gameByRawgId(rawgId: Int!): Game

    cart(id: ID!): Cart
    myCart: Cart

    orders: [Order!]!
    myOrders(first: Int = 20, after: ID): [Order!]!
    orderHistory(first: Int = 20, after: ID): OrderHistory!
    order(id: ID!): Order
  }

  type Mutation {
    logout: Boolean!
    logoutAll: Boolean!
    register(email: String!, password: String!, name: String!, phone: String, address: String): AuthPayload!
    login(email: String!, password: String!): AuthPayload!

    addToCart(gameId: ID!, quantity: Int!): Cart! @deprecated(reason: "Use addSkuToCart")
    addSkuToCart(skuId: ID!, quantity: Int!): Cart!
    removeFromCart(cartItemId: ID!): Cart!
    updateCartQuantity(cartItemId: ID!, quantity: Int!, expectedQuantity: Int!): Cart!
    clearCart: Cart!
    createOrder(customerName: String!, customerPhone: String!, quote: String!, idempotencyKey: ID!): Order!
    cancelOrder(id: ID!): Order!
    updateOrderStatus(id: ID!, status: String!): Order!
    
    addGame(rawgId: Int!, title: String!, price: Float!, image: String, stockQuantity: Int!): Game!
  }
`;

module.exports = typeDefs;
