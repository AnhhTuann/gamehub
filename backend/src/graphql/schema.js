const typeDefs = `#graphql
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
    price: Float!
    purchasePrice: Float!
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
    unitPrice: Float!
    lineTotal: Float!
    game: Game!
    quantity: Int!
  }

  type Cart {
    id: ID!
    userId: ID
    totalAmount: Float!
    quote: String!
    items: [CartItem!]!
  }

  type OrderItem {
    id: ID!
    orderId: ID!
    game: Game!
    quantity: Int!
    price: Float!
  }

  type Order {
    id: ID!
    customerName: String!
    customerPhone: String!
    customerAddress: String
    status: String!
    totalAmount: Float!
    discount: Float!
    shippingFee: Float!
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
