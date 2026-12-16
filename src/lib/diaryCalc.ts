export function computeDiarySummary(entries: Array<Record<string, unknown>>) {
  let totalExpense = 0;
  let totalRevenue = 0;
  const enriched = entries.map((e) => {
    const expense =
      Number(e.irrigation_cost || 0) +
      Number(e.fertilizer_cost || 0) +
      Number(e.seed_cost || 0) +
      Number(e.labor_cost || 0) +
      Number(e.machinery_cost || 0) +
      Number(e.other_cost || 0);
    const revenue =
      Number(e.total_revenue || 0) ||
      Number(e.harvest_quintals || 0) * Number(e.selling_price_per_quintal || 0);
    const netProfit = revenue - expense;
    totalExpense += expense;
    totalRevenue += revenue;
    return { ...e, totalExpense: expense, computedRevenue: revenue, netProfit };
  });
  return {
    entries: enriched,
    summary: {
      totalExpense,
      totalRevenue,
      netProfit: totalRevenue - totalExpense,
      entryCount: enriched.length,
    },
  };
}
