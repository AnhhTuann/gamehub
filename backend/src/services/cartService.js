function createCartService(prisma) {
  return {
    async getOrCreateCart(userId) {
      const include = { items: { include: { game: true } } };
      // DT-10 remains tracked until V0.2.0C selects and migrates the uniqueness model.
      const cart = await prisma.cart.findUnique({ where: { userId }, include });
      return cart ?? prisma.cart.create({ data: { userId }, include });
    },
  };
}

module.exports = { createCartService };
