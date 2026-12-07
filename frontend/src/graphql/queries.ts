import { gql } from '@apollo/client';

export const GET_PRODUCTS = gql`
  query GetGames {
    games {
      id
      title
      price
      description
      image
      stockQuantity
      createdAt
      addedBy {
        name
        role
        createdAt
      }
    }
  }
`;

export const GET_PRODUCT = gql`
  query GetGame($id: ID!) {
    game(id: $id) {
      id
      title
      price
      description
      image
      stockQuantity
      createdAt
      addedBy {
        name
        role
        createdAt
      }
    }
  }
`;

export const GET_CATEGORIES = gql`
  query GetCategories {
    categories {
      id
      name
      slug
    }
  }
`;

export const GET_BRANDS = gql`
  query GetBrands {
    brands {
      id
      name
    }
  }
`;

export const SELLING_CATALOG = gql`
  query SellingCatalog($after: ID, $search: String) {
    catalogPage(after: $after, search: $search) {
      nextCursor
      items {
        id rawgId title price: purchasePrice image description stockQuantity rating released
        genre { name slug }
      }
    }
  }
`;

export const SELLING_PRODUCT = gql`
  query SellingProduct($id: ID!) {
    game(id: $id) {
      id rawgId title price: purchasePrice image description stockQuantity rating released
      genre { name slug }
    }
  }
`;

export const SELLING_PRODUCT_BY_RAWG = gql`
  query SellingProductByRawg($id: Int!) {
    gameByRawgId(rawgId: $id) { id rawgId title price: purchasePrice stockQuantity }
  }
`;

export const MY_CART = gql`
  query MyCart {
    myCart {
      id totalAmount quote
      items {
        id quantity unitPrice lineTotal
        game { id title image stockQuantity }
      }
    }
  }
`;
