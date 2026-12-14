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

export const CATALOG_FACETS = gql`
  query CatalogFacets($search: String, $filter: CatalogFilterInput, $optionSearch: String) {
    catalogFacets(search: $search, filter: $filter, optionSearch: $optionSearch) { kind id name count }
  }
`;

export const CATALOG_SUGGESTIONS = gql`
  query CatalogSuggestions($search: String!) {
    catalogSuggestions(search: $search) { id title publicCover: image coverAttribution metadataAttribution }
  }
`;

export const SELLING_CATALOG = gql`
  query SellingCatalog($first: Int, $after: ID, $search: String, $filter: CatalogFilterInput, $sort: CatalogSort) {
    catalogPage(first: $first, after: $after, search: $search, filter: $filter, sort: $sort) {
      nextCursor
      items {
        id publicCover: image matchedSkuId coverAttribution rawgId title description rating released metadataAttribution
        genre { name slug }
        genres { name slug }
      }
    }
  }
`;

export const SELLING_PRODUCT = gql`
  query SellingProduct($id: ID!) {
    game(id: $id) {
      id rawgId title description rating released metadataAttribution
      genre { name slug }
      genres { name slug }
      catalogPlatforms: platforms { name }
      catalogDevelopers: developers { name }
      catalogPublishers: publishers { name }
      media { url attribution verified }
      variants {
        id code edition { name } platform { name } store { name }
        regionCode activation checkoutIssue
        price { money { amount currency verification } }
        availability { inStock }
      }
    }
  }
`;

export const SELLING_PRODUCT_BY_RAWG = gql`
  query SellingProductByRawg($id: Int!) {
    gameByRawgId(rawgId: $id) {
      id rawgId title description rating released metadataAttribution
      genres { name slug }
      catalogPlatforms: platforms { name }
      catalogDevelopers: developers { name }
      catalogPublishers: publishers { name }
      media { url attribution verified }
      variants {
        id code edition { name } platform { name } store { name }
        regionCode activation checkoutIssue
        price { money { amount currency verification } }
        availability { inStock }
      }
    }
  }
`;

export const MY_CART = gql`
  query MyCart {
    myCart {
      id quote checkoutIssue
      totalMoney { amount currency verification }
      items {
        id quantity
        unitMoney { amount currency verification }
        lineMoney { amount currency verification }
        maxQuantity
        sku { id code edition { name } platform { name } store { name } }
        game { id title image }
      }
    }
  }
`;

export const EXTERNAL_DEALS = gql`
  query ExternalDeals {
    externalDeals { dealId title storeName salePrice normalPrice currency url }
  }
`;
