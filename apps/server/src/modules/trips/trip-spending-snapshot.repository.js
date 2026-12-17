/**
 * Isolated repository. No new public route or database migration.
 * The owner filter applies to the parent trip before reading private relations.
 */
export function createTripSpendingSnapshotRepository(prismaClient) {
  if (typeof prismaClient?.trip?.findFirst !== 'function') {
    throw new TypeError('A Prisma trip repository is required.');
  }

  return {
    async getOwnedSpendingSnapshot({ userId, tripId }) {
      return prismaClient.trip.findFirst({
        // Scope the parent trip by both identifiers before selecting its private relations.
        where: { id: tripId, userId },
        select: {
          id: true,
          userId: true,
          budgetLimit: true,
          budgetCurrency: { select: { code: true } },
          budgetPlans: {
            where: { isCurrent: true },
            // A second current plan signals ambiguous reserve data to the snapshot service.
            take: 2,
            select: { reserveAmount: true },
          },
          expenses: {
            // Fetch one extra row to detect overflow instead of silently truncating expenses.
            take: 1001,
            orderBy: { id: 'asc' },
            select: { category: true, amount: true, currency: { select: { code: true } } },
          },
        },
      });
    },
  };
}
