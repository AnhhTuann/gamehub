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
    id: ID!
    rawgId: Int!
    title: String!
    description: String
    image: String
    price: Float! @deprecated(reason: "Historical Float. Use priceMoney")
    purchasePrice: Float @deprecated(reason: "Use priceMoney")
    priceMoney: Money!
    rating: Float!
    released: String
    createdAt: String!
    stockQuantity: Int!
    genre: Genre
    addedBy: User
  }

  type CartItem {
    id: ID!
    cartId: ID!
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

  type CatalogPage {
    items: [Game!]!
    nextCursor: ID
  }

  type OrderHistory {
    items: [Order!]!
    nextCursor: ID
  }

  type Query {
    users: [User!]!
    user(id: ID!): User
    me: User
    sessionExpiresAt: String
    canViewAdmin: Boolean!

    games(first: Int = 20, after: ID): [Game!]!
    catalogPage(first: Int = 20, after: ID, search: String): CatalogPage!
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

    addToCart(gameId: ID!, quantity: Int!): Cart!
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
