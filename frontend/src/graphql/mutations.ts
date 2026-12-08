import { gql } from '@apollo/client';

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      expiresAt
      user {
        id
        email
        name
        role
      }
    }
  }
`;

export const REGISTER = gql`
  mutation Register($email: String!, $password: String!, $name: String!) {
    register(email: $email, password: $password, name: $name) {
      expiresAt
      user {
        id
        email
        name
        role
      }
    }
  }
`;

export const ADD_TO_CART = gql`
  mutation AddToCart($skuId: ID!, $quantity: Int!) {
    addSkuToCart(skuId: $skuId, quantity: $quantity) { id }
  }
`;

export const UPDATE_CART_QUANTITY = gql`
  mutation UpdateCartQuantity($cartItemId: ID!, $quantity: Int!, $expectedQuantity: Int!) {
    updateCartQuantity(cartItemId: $cartItemId, quantity: $quantity, expectedQuantity: $expectedQuantity) { id }
  }
`;

export const REMOVE_FROM_CART = gql`
  mutation RemoveFromCart($cartItemId: ID!) {
    removeFromCart(cartItemId: $cartItemId) { id }
  }
`;

export const CREATE_ORDER = gql`
  mutation CreateOrder($customerName: String!, $customerPhone: String!, $quote: String!, $idempotencyKey: ID!) {
    createOrder(customerName: $customerName, customerPhone: $customerPhone, quote: $quote, idempotencyKey: $idempotencyKey) {
      id
      status
      totalMoney { amount currency verification }
      reservationExpiresAt
    }
  }
`;

export const CANCEL_ORDER = gql`
  mutation CancelOrder($id: ID!) { cancelOrder(id: $id) { id status } }
`;

export const MY_ORDERS = gql`
  query MyOrders($after: ID) {
    orderHistory(first: 20, after: $after) {
      nextCursor
      items {
        id status createdAt reservationExpiresAt itemCount
        totalMoney { amount currency verification }
        items {
          id quantity
          unitMoney { amount currency verification }
          purchaseSnapshot { gameTitle edition platform store }
          game { title image }
        }
      }
    }
  }
`;

export const ADD_GAME = gql`
  mutation AddGame($rawgId: Int!, $title: String!, $price: Float!, $image: String, $stockQuantity: Int!) {
    addGame(rawgId: $rawgId, title: $title, price: $price, image: $image, stockQuantity: $stockQuantity) {
      id
      title
      stockQuantity
      addedBy {
        name
        role
        createdAt
      }
    }
  }
`;
